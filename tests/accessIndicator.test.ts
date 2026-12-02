import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { generateDemoDataset } from '../src/data/generateDemoDataset.ts'
import { canPublishModel, rolePaths, visibleVehiclesFor } from '../src/domain/access.ts'
import { assessIndicatorReadiness, demoSampleCounts } from '../src/domain/indicatorReadiness.ts'
import { domesticAdaptationNote, runtimeDependencies } from '../src/domain/dependencies.ts'

describe('角色范围与指标口径', () => {
  const dataset = generateDemoDataset()

  it('修理分队看不到模型发布，审计员能进入审计页面', () => {
    assert.equal(rolePaths['修理分队'].includes('/models'), false)
    assert.equal(canPublishModel('修理分队'), false)
    assert.equal(canPublishModel('系统管理员'), true)
    assert.equal(rolePaths['安全审计员'].includes('/system'), true)
    const repair = dataset.accounts.find((item) => item.role === '修理分队')
    assert.ok(repair)
    const visible = visibleVehiclesFor(dataset, repair.id)
    assert.ok(visible.length > 0)
    assert.ok(visible.length < dataset.vehicles.length)
    assert.ok(visible.every((item) => item.unitName === repair.organization))
    assert.ok(visible.some((item) => item.id === 'VEH-001'))
  })

  it('当前演示样本不足，不给出准确率或虚警率达标结论', () => {
    const readiness = assessIndicatorReadiness(demoSampleCounts())
    assert.equal(readiness.status, '样本不足')
    assert.ok(readiness.items.every((item) => item.ready === false))
    assert.ok(readiness.items.every((item) => item.reason.includes('样本不足')))
    const text = JSON.stringify(readiness)
    assert.equal(text.includes('准确率不低于90%'), false)
    assert.equal(text.includes('虚警率不高于5%'), false)
    assert.match(domesticAdaptationNote, /未完成国产化适配/)
    assert.ok(runtimeDependencies.some((item) => item.name === 'Vue' && item.version === '3.5.46'))
    assert.ok(dataset.modelRuns.every((run) => dataset.modelArtifacts.some((model) => model.version === run.modelVersion)))
  })
})
