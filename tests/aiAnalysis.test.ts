import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { generateDemoDataset } from '../src/data/generateDemoDataset.ts'
import { advanceAlertWorkflow, buildAiDecisionChain } from '../src/domain/aiAnalysis.ts'

describe('AI 分析与预警闭环', () => {
  const dataset = generateDemoDataset()
  const vehicle = dataset.vehicles[0]

  it('由同一车辆形成可追溯的评估、诊断、寿命和预警结果', () => {
    const chain = buildAiDecisionChain(dataset, vehicle.id)

    assert.equal(chain.vehicle.id, vehicle.id)
    assert.ok(chain.assessment)
    assert.ok(chain.modelRun)
    assert.ok(chain.diagnoses.length > 0)
    assert.ok(chain.predictions.length > 0)
    assert.ok(chain.alerts.length > 0)
    assert.equal(chain.workOrders.length, 0)
    assert.ok(chain.systemScores.length >= 6)
    assert.ok(chain.systemScores.some((item) => item.name === '行动系统'))
    assert.ok(chain.evidence.length >= 3)
    assert.ok(chain.modelRun?.isMock)
    assert.ok(chain.diagnoses.every((item) => item.vehicleId === vehicle.id))
    assert.ok(chain.predictions.every((item) => item.vehicleId === vehicle.id))
    assert.ok(chain.alerts.every((item) => item.vehicleId === vehicle.id))
  })

  it('相同输入重复分析得到一致结果', () => {
    assert.deepEqual(buildAiDecisionChain(dataset, vehicle.id), buildAiDecisionChain(dataset, vehicle.id))
  })

  it('确认预警时生成待派发工单且不改动原数据', () => {
    const alert = dataset.alerts.find((item) => item.vehicleId === vehicle.id && item.status === '待确认')
    assert.ok(alert)
    assert.equal(dataset.workOrders.find((item) => item.alertId === alert.id), undefined)

    const next = advanceAlertWorkflow(dataset, alert.id)
    const nextAlert = next.alerts.find((item) => item.id === alert.id)
    const nextOrder = next.workOrders.find((item) => item.alertId === alert.id)

    assert.equal(nextAlert?.status, '处置中')
    assert.equal(nextOrder?.status, '待派发')
    assert.equal(alert.status, '待确认')
    assert.equal(next.auditEvents[0]?.action, '确认预警')
  })

  it('没有人工结论时不能直接关闭预警', () => {
    const alert = dataset.alerts.find((item) => item.vehicleId === vehicle.id && item.status === '待确认')
    assert.ok(alert)
    const confirmed = advanceAlertWorkflow(dataset, alert.id)
    const again = advanceAlertWorkflow(confirmed, alert.id)

    assert.equal(again.alerts.find((item) => item.id === alert.id)?.status, '处置中')
    assert.equal(again.workOrders.find((item) => item.alertId === alert.id)?.status, '待派发')
  })

  it('紧急预警没有再次确认时保持打开', () => {
    const alert = dataset.alerts.find((item) => item.level === '紧急')
    assert.ok(alert)
    const confirmed = advanceAlertWorkflow(dataset, alert.id)
    const closed = advanceAlertWorkflow(confirmed, alert.id, { conclusion: '人工关闭' })

    assert.equal(closed.alerts.find((item) => item.id === alert.id)?.status, '处置中')
    const finished = advanceAlertWorkflow(confirmed, alert.id, { conclusion: '人工关闭', confirmed: true })
    assert.equal(finished.alerts.find((item) => item.id === alert.id)?.status, '已关闭')
  })
})
