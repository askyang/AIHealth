import type { DemoDataset, SparePart, WorkOrder } from './demo.ts'

export interface MaintenancePlan {
  order: WorkOrder
  requiredPart: SparePart
  estimatedHours: number
  resourceStatus: '资源满足' | '库存不足'
  level: '基层检查' | '中修保障' | '重点检修'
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

  return {
    order,
    requiredPart,
    estimatedHours,
    resourceStatus: requiredPart.stock > 0 ? '资源满足' : '库存不足',
    level: alert?.level === '紧急' ? '重点检修' : alert?.level === '警告' ? '中修保障' : '基层检查',
    reasons: [
      alert ? `${alert.level}预警：${alert.title}` : '关联预警待复核',
      diagnosis?.conclusion ?? '诊断结论待人工确认',
      prediction ? `预测剩余寿命 ${prediction.remainingHours} 小时` : '寿命预测数据不足',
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

  const vehicle = dataset.vehicles.find((item) => item.id === order.vehicleId)
  if (!vehicle) throw new Error(`未找到装备：${order.vehicleId}`)
  const verifiedScore = Math.min(99, Math.round((vehicle.healthScore + 8) * 10) / 10)
  const feedbackId = `FB-${String(dataset.maintenanceFeedback.length + 1).padStart(4, '0')}`
  const sourceRecord = dataset.ingestionRecords.find((item) => item.vehicleId === order.vehicleId) ?? dataset.ingestionRecords[0]

  return {
    ...dataset,
    workOrders: dataset.workOrders.map((item) => item.id === workOrderId ? { ...item, status: '已完成' } : item),
    alerts: dataset.alerts.map((item) => item.id === order.alertId ? { ...item, status: '已关闭' } : item),
    vehicles: dataset.vehicles.map((item) => item.id === order.vehicleId ? { ...item, healthScore: verifiedScore, healthLevel: verifiedScore >= 90 ? 'A' : verifiedScore >= 75 ? 'B' : verifiedScore >= 60 ? 'C' : 'D' } : item),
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
  }
}
