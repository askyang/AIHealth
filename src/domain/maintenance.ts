import { appendAudit } from './audit.ts'
import type { DemoDataset, RepairLevel, RepairTiming, SparePart, WorkOrder } from './demo.ts'
import { aggregateHealth } from './healthScore.ts'

export interface MaintenancePlan {
  order: WorkOrder
  requiredPart: SparePart
  estimatedHours: number
  resourceStatus: '资源满足' | '库存不足'
  level: RepairLevel
  timing: RepairTiming
  alternative: '' | '降级使用' | '延期' | '调剂'
  alternativeReason: string
  reasons: string[]
}

export function buildMaintenancePlan(dataset: DemoDataset, workOrderId: string): MaintenancePlan {
  const order = dataset.workOrders.find((item) => item.id === workOrderId)
  if (!order) throw new Error(`未找到维修工单：${workOrderId}`)
  const alert = dataset.alerts.find((item) => item.id === order.alertId)
  const diagnosis = dataset.diagnoses.find((item) => item.vehicleId === order.vehicleId)
  const prediction = dataset.predictions.find((item) => item.vehicleId === order.vehicleId)
  const requiredPart = dataset.spareParts.find((item) => order.title.includes(item.componentName)) ?? dataset.spareParts[0]
  const estimatedHours = alert?.level === '紧急' ? 8 : alert?.level === '警告' ? 6 : 4
  const level: RepairLevel = alert?.level === '紧急' ? '基地级' : alert?.level === '警告' ? '中继级' : '分队级'
  const timing: RepairTiming = alert?.level === '紧急' ? '立即' : alert?.level === '警告' ? '任务间隙' : '计划修理'
  const short = requiredPart.stock <= 0
  const alternative = !short ? '' : requiredPart.leadTimeDays > 7 ? '调剂' : '延期'

  return {
    order,
    requiredPart,
    estimatedHours,
    resourceStatus: short ? '库存不足' : '资源满足',
    level,
    timing,
    alternative,
    alternativeReason: short ? `${requiredPart.componentName}库存为 0，供货周期 ${requiredPart.leadTimeDays} 天，建议${alternative}` : '',
    reasons: [
      alert ? `${alert.level}预警：${alert.title}` : '关联预警待复核',
      diagnosis?.conclusion ?? '诊断结论待人工确认',
      prediction?.applicable ? `预测剩余寿命 ${prediction.remainingHours} 摩托小时` : (prediction?.pauseReason || '寿命预测已暂停'),
    ],
  }
}

export function advanceMaintenanceWorkflow(dataset: DemoDataset, workOrderId: string): DemoDataset {
  const plan = buildMaintenancePlan(dataset, workOrderId)
  const order = plan.order
  if (order.status === '已完成') return dataset
  if (order.status === '待派发') {
    return {
      ...dataset,
      workOrders: dataset.workOrders.map((item) => item.id === workOrderId ? { ...item, status: '执行中' } : item),
      alerts: dataset.alerts.map((item) => item.id === order.alertId ? { ...item, status: '处置中' } : item),
    }
  }

  if (plan.resourceStatus === '库存不足') return dataset
  const vehicle = dataset.vehicles.find((item) => item.id === order.vehicleId)
  if (!vehicle) throw new Error(`未找到装备：${order.vehicleId}`)
  const quality = dataset.dataBatches.filter((item) => item.vehicleId === vehicle.id).at(-1)?.qualityScore ?? 90
  const vehicleComponents = dataset.vehicleComponents.map((item) => item.vehicleId === vehicle.id && item.id === order.componentId ? { ...item, score: 90 } : item)
  const health = aggregateHealth(vehicleComponents.filter((item) => item.vehicleId === vehicle.id), quality)
  const verifiedScore = health.score
  const feedbackId = `FB-${String(dataset.maintenanceFeedback.length + 1).padStart(4, '0')}`
  const sourceRecord = dataset.ingestionRecords.find((item) => item.vehicleId === order.vehicleId) ?? dataset.ingestionRecords[0]
  const latestAssessment = dataset.assessments.filter((item) => item.vehicleId === vehicle.id).at(-1)

  return appendAudit({
    ...dataset,
    vehicleComponents,
    workOrders: dataset.workOrders.map((item) => item.id === workOrderId ? { ...item, status: '已完成' } : item),
    alerts: dataset.alerts.map((item) => item.id === order.alertId ? { ...item, status: '已关闭' } : item),
    vehicles: dataset.vehicles.map((item) => item.id === order.vehicleId ? { ...item, healthScore: verifiedScore, healthLevel: health.level } : item),
    assessments: dataset.assessments.map((item) => item.id === latestAssessment?.id ? { ...item, score: verifiedScore, level: health.level, confidence: health.confidence, subsystemScores: health.subsystemScores, factors: health.factors } : item),
    spareParts: dataset.spareParts.map((item) => item.id === plan.requiredPart.id ? { ...item, stock: Math.max(0, item.stock - 1) } : item),
    maintenanceFeedback: [...dataset.maintenanceFeedback, {
      id: feedbackId,
      workOrderId,
      vehicleId: order.vehicleId,
      conclusion: '已完成维修作业与修后健康验证',
      actualHours: plan.estimatedHours,
      verifiedScore,
    }],
    trainingSamples: [...dataset.trainingSamples, {
      id: `SMP-${String(dataset.trainingSamples.length + 1).padStart(4, '0')}`,
      vehicleId: order.vehicleId,
      sourceRecordId: sourceRecord.id,
      modality: sourceRecord.modalities[0],
      label: `${plan.requiredPart.componentName}维修确认样本`,
      reviewStatus: '待审核',
    }],
  }, { action: '完成维修', operator: '修理分队', target: workOrderId })
}
