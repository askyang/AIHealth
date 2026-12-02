import type { DemoDataset } from './demo.ts'

function round(value: number, digits = 1) {
  const scale = 10 ** digits
  return Math.round(value * scale) / scale
}

export function buildOverviewStats(dataset: DemoDataset) {
  const latestAssessments = dataset.vehicles.map((vehicle) =>
    dataset.assessments.filter((item) => item.vehicleId === vehicle.id).at(-1),
  )
  const changes = dataset.vehicles.map((vehicle) => {
    const history = dataset.assessments.filter((item) => item.vehicleId === vehicle.id)
    const latest = history.at(-1)
    const previous = history.at(-2)
    if (!latest || !previous) return 0
    return latest.score - previous.score
  })
  const confidenceValues = latestAssessments.flatMap((item) => item ? [item.confidence] : [])
  const versions = new Set(dataset.modelRuns.map((item) => item.modelVersion))
  const averageHealth = dataset.vehicles.length
    ? round(dataset.vehicles.reduce((sum, vehicle) => sum + vehicle.healthScore, 0) / dataset.vehicles.length)
    : 0

  return {
    vehicleCount: dataset.vehicles.length,
    typeCount: dataset.vehicleTypes.length,
    averageHealth,
    averageChange: changes.length ? round(changes.reduce((sum, value) => sum + value, 0) / changes.length) : 0,
    riskCount: dataset.vehicles.filter((vehicle) => vehicle.healthLevel === 'C' || vehicle.healthLevel === 'D').length,
    openAlertCount: dataset.alerts.filter((alert) => alert.status !== '已关闭').length,
    telemetryCount: dataset.telemetry.length,
    modelLabel: versions.size === 1 ? [...versions][0] : '演示数据',
    confidence: confidenceValues.length
      ? round(confidenceValues.reduce((sum, value) => sum + value, 0) / confidenceValues.length, 2)
      : 0,
    pipeline: [
      ['01', '数据汇聚', `${dataset.dataBatches.length} 批次已治理`],
      ['02', '健康评估', `${dataset.assessments.length} 次分析任务`],
      ['03', '故障诊断', `${dataset.diagnoses.length} 条诊断记录`],
      ['04', '寿命预测', `${dataset.predictions.length} 个关键部件`],
      ['05', '预警处置', `${dataset.alerts.length} 条闭环记录`],
      ['06', '维修反馈', `${dataset.workOrders.length} 张维修工单`],
    ],
  }
}
