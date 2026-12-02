import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { generateDemoDataset } from '../src/data/generateDemoDataset.ts'
import {
  answerKnowledgeQuestion,
  publishModelVersion,
  rollbackModelVersion,
  searchKnowledge,
} from '../src/domain/knowledgeModels.ts'

describe('知识库与模型治理', () => {
  const dataset = generateDemoDataset()

  it('知识检索只返回已审核条目并保留本地出处', () => {
    const results = searchKnowledge(dataset, '负重轮轴承')

    assert.ok(results.length > 0)
    assert.ok(results.every((item) => item.reviewStatus === '已审核'))
    assert.ok(results.every((item) => item.sourceTitle && item.version))
  })

  it('有知识覆盖时回答包含引用出处', () => {
    const answer = answerKnowledgeQuestion(dataset, '负重轮轴承异响如何检查')

    assert.equal(answer.grounded, true)
    assert.ok(answer.answer.length > 10)
    assert.ok(answer.citations.length > 0)
    assert.ok(answer.citations.every((item) => item.startsWith('KB-')))
    assert.ok(answer.matchedEntries.every((item) => item.componentName === '负重轮轴承'))
  })

  it('无知识覆盖时明确拒答且不生成处置步骤', () => {
    const answer = answerKnowledgeQuestion(dataset, '如何改装火炮控制系统')

    assert.equal(answer.grounded, false)
    assert.match(answer.answer, /^无依据/)
    assert.deepEqual(answer.citations, [])
  })

  it('发布候选模型时归档同类现网版本并记录审计事件', () => {
    const candidate = dataset.modelArtifacts.find((item) => item.status === '候选' && item.evaluationPassed)
    assert.ok(candidate)
    const beforePublished = dataset.modelArtifacts.find((item) => item.modelType === candidate.modelType && item.status === '已发布')
    assert.ok(beforePublished)

    assert.equal(publishModelVersion(dataset, candidate.id), dataset)
    const next = publishModelVersion(dataset, candidate.id, { confirmed: true })

    assert.equal(next.modelArtifacts.find((item) => item.id === candidate.id)?.status, '已发布')
    assert.equal(next.modelArtifacts.find((item) => item.id === beforePublished.id)?.status, '已归档')
    assert.equal(next.modelAuditEvents.length, dataset.modelAuditEvents.length + 1)
    assert.equal(next.auditEvents[0]?.action, '发布模型')
  })

  it('可回滚到同类历史版本且形成回滚审计', () => {
    const published = dataset.modelArtifacts.find((item) => item.status === '已发布')
    const archived = dataset.modelArtifacts.find((item) => item.modelType === published?.modelType && item.status === '已归档')
    assert.ok(published)
    assert.ok(archived)

    assert.equal(rollbackModelVersion(dataset, archived.id), dataset)
    const next = rollbackModelVersion(dataset, archived.id, { confirmed: true })

    assert.equal(next.modelArtifacts.find((item) => item.id === archived.id)?.status, '已发布')
    assert.equal(next.modelArtifacts.find((item) => item.id === published.id)?.status, '已归档')
    assert.equal(next.modelAuditEvents.at(-1)?.action, '回滚')
  })
})
