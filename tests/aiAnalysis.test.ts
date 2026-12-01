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
    assert.ok(chain.workOrders.length > 0)
    assert.ok(chain.systemScores.length >= 5)
    assert.ok(chain.evidence.length >= 3)
    assert.ok(chain.modelRun?.isMock)
    assert.ok(chain.diagnoses.every((item) => item.vehicleId === vehicle.id))
    assert.ok(chain.predictions.every((item) => item.vehicleId === vehicle.id))
    assert.ok(chain.alerts.every((item) => item.vehicleId === vehicle.id))
  })

  it('相同输入重复分析得到一致结果', () => {
    assert.deepEqual(buildAiDecisionChain(dataset, vehicle.id), buildAiDecisionChain(dataset, vehicle.id))
  })

  it('确认预警时同步推进关联维修工单且不改动原数据', () => {
    const alert = dataset.alerts.find((item) => item.status === '待确认')
    assert.ok(alert)
    const originalOrder = dataset.workOrders.find((item) => item.alertId === alert.id)
    assert.ok(originalOrder)

    const next = advanceAlertWorkflow(dataset, alert.id)
    const nextAlert = next.alerts.find((item) => item.id === alert.id)
    const nextOrder = next.workOrders.find((item) => item.alertId === alert.id)

    assert.equal(nextAlert?.status, '处置中')
    assert.equal(nextOrder?.status, '执行中')
    assert.equal(alert.status, '待确认')
    assert.equal(originalOrder.status, '待派发')
  })

  it('处置完成后关闭预警并完成关联工单', () => {
    const alert = dataset.alerts.find((item) => item.status === '处置中')
    assert.ok(alert)

    const next = advanceAlertWorkflow(dataset, alert.id)

    assert.equal(next.alerts.find((item) => item.id === alert.id)?.status, '已关闭')
    assert.equal(next.workOrders.find((item) => item.alertId === alert.id)?.status, '已完成')
  })
})
