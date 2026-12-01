import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { generateDemoDataset } from '../src/data/generateDemoDataset.ts'
import { advanceMaintenanceWorkflow, buildMaintenancePlan } from '../src/domain/maintenance.ts'

describe('离线数据接入与维修保障闭环', () => {
  const dataset = generateDemoDataset()

  it('同时覆盖人工多模态上报和按小时自动同步数据', () => {
    const manual = dataset.ingestionRecords.filter((item) => item.sourceType === '人工多模态')
    const scheduled = dataset.ingestionRecords.filter((item) => item.sourceType === '周期同步')

    assert.ok(manual.length >= 100)
    assert.ok(scheduled.length >= 100)
    assert.ok(manual.some((item) => item.modalities.includes('照片')))
    assert.ok(manual.some((item) => item.modalities.includes('声音')))
    assert.ok(manual.every((item) => item.operatorOpinion))
    assert.ok(scheduled.every((item) => item.syncIntervalMinutes === 60))
    assert.ok(scheduled.some((item) => item.modalities.includes('故障码')))
    assert.ok(dataset.ingestionRecords.every((item) => item.sourceType !== ('实时接入' as never)))
  })

  it('为维修工单生成包含资源校验和推荐依据的方案', () => {
    const order = dataset.workOrders.find((item) => item.status === '执行中')
    assert.ok(order)
    const plan = buildMaintenancePlan(dataset, order.id)

    assert.equal(plan.order.id, order.id)
    assert.ok(plan.requiredPart)
    assert.ok(plan.reasons.length >= 3)
    assert.ok(plan.estimatedHours > 0)
    assert.ok(['资源满足', '库存不足'].includes(plan.resourceStatus))
  })

  it('完成维修后同步关闭预警、扣减库存、改善健康并形成训练样本', () => {
    const order = dataset.workOrders.find((item) => item.status === '执行中')
    assert.ok(order)
    const plan = buildMaintenancePlan(dataset, order.id)
    const vehicleBefore = dataset.vehicles.find((item) => item.id === order.vehicleId)
    assert.ok(vehicleBefore)
    const stockBefore = plan.requiredPart.stock

    const next = advanceMaintenanceWorkflow(dataset, order.id)
    const nextOrder = next.workOrders.find((item) => item.id === order.id)
    const nextAlert = next.alerts.find((item) => item.id === order.alertId)
    const nextVehicle = next.vehicles.find((item) => item.id === order.vehicleId)
    const nextPart = next.spareParts.find((item) => item.id === plan.requiredPart.id)

    assert.equal(nextOrder?.status, '已完成')
    assert.equal(nextAlert?.status, '已关闭')
    assert.ok((nextVehicle?.healthScore ?? 0) > vehicleBefore.healthScore)
    assert.equal(nextPart?.stock, stockBefore - 1)
    assert.equal(next.maintenanceFeedback.length, dataset.maintenanceFeedback.length + 1)
    assert.equal(next.trainingSamples.length, dataset.trainingSamples.length + 1)
    assert.equal(order.status, '执行中')
  })
})
