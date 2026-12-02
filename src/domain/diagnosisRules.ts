import type { ConclusionType, DiagnosisKind, KnowledgeEntry } from './demo.ts'

export type { ConclusionType }

export function classifyDiagnosis(kind: DiagnosisKind, confidence: number, threshold: number | null): ConclusionType {
  if (kind === '传感器异常') return '传感器异常'
  if (kind === '未见明确故障') return '疑似'
  if (threshold == null || confidence < threshold) return '疑似'
  return '确定'
}

export function checksForComponent(entries: KnowledgeEntry[], componentName: string) {
  return entries
    .filter((item) => item.reviewStatus === '已审核' && item.componentName === componentName)
    .flatMap((item) => item.recommendedChecks)
    .filter((item, index, all) => all.indexOf(item) === index)
    .slice(0, 3)
}
