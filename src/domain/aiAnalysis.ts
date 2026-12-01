import type {
  Alert,
  Assessment,
  DemoDataset,
  Diagnosis,
  ModelRun,
  Prediction,
  Vehicle,
  WorkOrder,
} from './demo.ts'

export interface SystemScore {
  name: string
  score: number
  contribution: number
  status: '良好' | '关注' | '风险'
}

export interface AiDecisionChain {
  vehicle: Vehicle
  assessment?: Assessment
  modelRun?: ModelRun
  diagnoses: Diagnosis[]
  predictions: Prediction[]
  alerts: Alert[]
  workOrders: WorkOrder[]
  systemScores: SystemScore[]
  evidence: string[]
  conclusion: string
}

const systemOffsets = [
  ['动力系统', 4, 12],
  ['传动系统', -8, 24],
  ['行走系统', -12, 31],
  ['电气系统', 7, 9],
  ['液压系统', 1, 16],
] as const

function scoreStatus(score: number): SystemScore['status'] {
  if (score >= 80) return '良好'
  if (score >= 65) return '关注'
  return '风险'
}

export function buildAiDecisionChain(dataset: DemoDataset, vehicleId: string): AiDecisionChain {
  const vehicle = dataset.vehicles.find((item) => item.id === vehicleId)
  if (!vehicle) throw new Error(`未找到装备：${vehicleId}`)

  const assessments = dataset.assessments.filter((item) => item.vehicleId === vehicleId)
  const assessment = assessments.at(-1)
  const modelRun = dataset.modelRuns.findLast((item) => item.vehicleId === vehicleId)
  const diagnoses = dataset.diagnoses.filter((item) => item.vehicleId === vehicleId)
  const predictions = dataset.predictions.filter((item) => item.vehicleId === vehicleId)
  const alerts = dataset.alerts.filter((item) => item.vehicleId === vehicleId)
  const alertIds = new Set(alerts.map((item) => item.id))
  const workOrders = dataset.workOrders.filter((item) => alertIds.has(item.alertId))
  const baseScore = assessment?.score ?? vehicle.healthScore
  const systemScores = systemOffsets.map(([name, offset, contribution]) => {
    const score = Math.max(45, Math.min(99, Math.round((baseScore + offset) * 10) / 10))
    return { name, score, contribution, status: scoreStatus(score) }
  })
  const weakest = [...systemScores].sort((a, b) => a.score - b.score)[0]
  const evidence = [
    ...(modelRun?.evidence ?? []),
    `${weakest.name}健康度 ${weakest.score} 分，为当前最低项`,
    diagnoses[0]?.conclusion ?? '当前未发现明确故障征兆',
  ]

  return {
    vehicle,
    assessment,
    modelRun,
    diagnoses,
    predictions,
    alerts,
    workOrders,
    systemScores,
    evidence,
    conclusion: `${vehicle.name}整体健康等级 ${assessment?.level ?? vehicle.healthLevel}，${weakest.name}为主要风险贡献项。`,
  }
}

export function advanceAlertWorkflow(dataset: DemoDataset, alertId: string): DemoDataset {
  const alert = dataset.alerts.find((item) => item.id === alertId)
  if (!alert) throw new Error(`未找到预警：${alertId}`)

  const nextAlertStatus = alert.status === '待确认' ? '处置中' : alert.status === '处置中' ? '已关闭' : '已关闭'
  const nextOrderStatus = nextAlertStatus === '处置中' ? '执行中' : '已完成'

  return {
    ...dataset,
    alerts: dataset.alerts.map((item) => item.id === alertId ? { ...item, status: nextAlertStatus } : item),
    workOrders: dataset.workOrders.map((item) =>
      item.alertId === alertId ? { ...item, status: nextOrderStatus } : item,
    ),
  }
}
