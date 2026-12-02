import { appendAudit } from './audit.ts'
import type { DemoDataset, KnowledgeEntry } from './demo.ts'

export interface GroundedAnswer {
  grounded: boolean
  answer: string
  citations: string[]
  matchedEntries: KnowledgeEntry[]
}

export function searchKnowledge(dataset: DemoDataset, query: string): KnowledgeEntry[] {
  const normalized = query.trim().toLowerCase()
  const reviewed = dataset.knowledgeEntries.filter((item) => item.reviewStatus === '已审核')
  if (!normalized) return reviewed
  const genericKeywords = new Set(['检查', '健康', '异常', '维修', '样本', '反馈'])
  const specificMatches = reviewed.filter((item) => item.keywords.some((keyword) =>
    !genericKeywords.has(keyword) && normalized.includes(keyword.toLowerCase()),
  ))
  if (specificMatches.length) return specificMatches
  return reviewed.filter((item) => item.keywords.some((keyword) => normalized.includes(keyword.toLowerCase())))
}

export function answerKnowledgeQuestion(dataset: DemoDataset, question: string): GroundedAnswer {
  const matchedEntries = searchKnowledge(dataset, question).slice(0, 3)
  if (!matchedEntries.length) {
    return { grounded: false, answer: '无依据：本地已审核知识库未覆盖该问题，无法生成处置步骤，请提交专业人员复核。', citations: [], matchedEntries: [] }
  }
  const primary = matchedEntries[0]
  return {
    grounded: true,
    answer: `${primary.conclusion} 建议依次执行：${primary.recommendedChecks.join('；')}。`,
    citations: matchedEntries.map((item) => item.id),
    matchedEntries,
  }
}

export function publishModelVersion(dataset: DemoDataset, modelId: string, options?: { confirmed?: boolean; operator?: string }): DemoDataset {
  const target = dataset.modelArtifacts.find((item) => item.id === modelId)
  if (!target) throw new Error(`未找到模型：${modelId}`)
  if (!options?.confirmed) return dataset
  if (target.status !== '候选') throw new Error('仅候选模型可以发布')
  if (!target.evaluationPassed || target.reviewedSampleCount < 20) throw new Error('评测未通过或已审核样本不足，禁止发布')
  const operator = options.operator ?? '系统管理员'
  return appendAudit({
    ...dataset,
    modelArtifacts: dataset.modelArtifacts.map((item) => item.id === modelId ? { ...item, status: '已发布' } : item.modelType === target.modelType && item.status === '已发布' ? { ...item, status: '已归档' } : item),
    modelAuditEvents: [...dataset.modelAuditEvents, { id: `AUD-MDL-${String(dataset.modelAuditEvents.length + 1).padStart(4, '0')}`, modelId, action: '发布', operator, reason: '候选评测及样本门禁通过，并完成再次确认', createdAt: new Date(Date.UTC(2026, 11, 1, 8, dataset.modelAuditEvents.length)).toISOString() }],
  }, { action: '发布模型', operator, target: modelId })
}

export function rollbackModelVersion(dataset: DemoDataset, modelId: string, options?: { confirmed?: boolean; operator?: string }): DemoDataset {
  const target = dataset.modelArtifacts.find((item) => item.id === modelId)
  if (!target) throw new Error(`未找到模型：${modelId}`)
  if (!options?.confirmed) return dataset
  if (target.status !== '已归档') throw new Error('仅可回滚到已归档版本')
  const operator = options.operator ?? '系统管理员'
  return appendAudit({
    ...dataset,
    modelArtifacts: dataset.modelArtifacts.map((item) => item.id === modelId ? { ...item, status: '已发布' } : item.modelType === target.modelType && item.status === '已发布' ? { ...item, status: '已归档' } : item),
    modelAuditEvents: [...dataset.modelAuditEvents, { id: `AUD-MDL-${String(dataset.modelAuditEvents.length + 1).padStart(4, '0')}`, modelId, action: '回滚', operator, reason: '回滚到历史稳定版本，并完成再次确认', createdAt: new Date(Date.UTC(2026, 11, 1, 9, dataset.modelAuditEvents.length)).toISOString() }],
  }, { action: '回滚模型', operator, target: modelId })
}
