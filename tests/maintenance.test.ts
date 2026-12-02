import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { generateDemoDataset } from '../src/data/generateDemoDataset.ts'
import { advanceAlertWorkflow } from '../src/domain/aiAnalysis.ts'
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

  it('确认预警后生成包含级别、时机和资源校验的方案', () => {
    const alert = dataset.alerts.find((item) => item.componentName === '负重轮轴承')
    assert.ok(alert)
    const confirmed = advanceAlertWorkflow(dataset, alert.id)
    const order = confirmed.workOrders.find((item) => item.alertId === alert.id)
    assert.ok(order)
    const plan = buildMaintenancePlan(confirmed, order.id)

    assert.equal(plan.order.status, '待派发')
    assert.ok(['分队级', '中继级', '基地级'].includes(plan.level))
    assert.ok(['立即', '任务间隙', '计划修理'].includes(plan.timing))
    assert.equal(plan.resourceStatus, '资源满足')
    assert.equal(plan.alternative, '')
    assert.ok(plan.reasons.length >= 3)
  })

  it('库存为零时给出调剂或延期，不显示资源满足', () => {
    const alert = dataset.alerts.find((item) => item.componentName === '液压泵')
    assert.ok(alert)
    const zeroed = {
      ...dataset,
      spareParts: dataset.spareParts.map((item) => item.componentName === '液压泵' ? { ...item, stock: 0 } : item),
    }
    const confirmed = advanceAlertWorkflow(zeroed, alert.id)
    const order = confirmed.workOrders.find((item) => item.alertId === alert.id)
    assert.ok(order)
    const plan = buildMaintenancePlan(confirmed, order.id)

    assert.equal(plan.resourceStatus, '库存不足')
    assert.ok(plan.alternative === '调剂' || plan.alternative === '延期')
    assert.ok(plan.alternativeReason.includes('库存为 0'))
  })

  it('完成维修后关闭预警、扣减库存，并按同一规则回写评估', () => {
    const alert = dataset.alerts.find((item) => item.vehicleId === 'VEH-001')
    assert.ok(alert)
    const confirmed = advanceAlertWorkflow(dataset, alert.id)
    const order = confirmed.workOrders.find((item) => item.alertId === alert.id)
    assert.ok(order)
    const dispatched = advanceMaintenanceWorkflow(confirmed, order.id)
    assert.equal(dispatched.workOrders.find((item) => item.id === order.id)?.status, '执行中')
    const before = dispatched.vehicles.find((item) => item.id === 'VEH-001')
    const stockBefore = buildMaintenancePlan(dispatched, order.id).requiredPart.stock

    const next = advanceMaintenanceWorkflow(dispatched, order.id)
    const vehicle = next.vehicles.find((item) => item.id === 'VEH-001')
    const assessment = next.assessments.filter((item) => item.vehicleId === 'VEH-001').at(-1)
    const sample = next.trainingSamples.at(-1)

    assert.equal(next.workOrders.find((item) => item.id === order.id)?.status, '已完成')
    assert.equal(next.alerts.find((item) => item.id === alert.id)?.status, '已关闭')
    assert.ok((vehicle?.healthScore ?? 0) > (before?.healthScore ?? 100))
    assert.equal(vehicle?.healthScore, assessment?.score)
    assert.equal(vehicle?.healthLevel, assessment?.level)
    assert.equal(next.spareParts.find((item) => item.componentName === '负重轮轴承')?.stock, stockBefore - 1)
    assert.equal(sample?.reviewStatus, '待审核')
    assert.equal(order.status, '待派发')
  })
})
