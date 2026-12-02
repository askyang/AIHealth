import { appendAudit } from './audit.ts'
import type {
  Alert,
  Assessment,
  DemoDataset,
  Diagnosis,
  ModelRun,
  Prediction,
  RepairTiming,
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
  const systemScores = (assessment?.subsystemScores ?? []).map((item) => ({
    name: item.name,
    score: item.score,
    contribution: item.contribution,
    status: scoreStatus(item.score),
  }))
  const weakest = [...systemScores].sort((a, b) => a.score - b.score)[0]
  const evidence = [
    ...(assessment?.factors.map((item) => `${item.name}风险贡献 ${item.contribution}`) ?? []),
    weakest ? `${weakest.name}健康度 ${weakest.score} 分，为当前最低项` : '分系统评分尚未生成',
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
    conclusion: `${vehicle.name}整体健康等级 ${assessment?.level ?? vehicle.healthLevel}，${weakest?.name ?? '分系统'}为主要风险贡献项。`,
  }
}

function repairTiming(level: Alert['level']): RepairTiming {
  if (level === '紧急') return '立即'
  if (level === '警告') return '任务间隙'
  return '计划修理'
}

export function advanceAlertWorkflow(dataset: DemoDataset, alertId: string, options?: { conclusion?: string; confirmed?: boolean; operator?: string }): DemoDataset {
  const alert = dataset.alerts.find((item) => item.id === alertId)
  if (!alert || alert.status === '已关闭') throw new Error(`未找到可处置预警：${alertId}`)
  const operator = options?.operator ?? '演示账号'

  if (alert.status === '待确认') {
    const order: WorkOrder = {
      id: `WO-${String(dataset.workOrders.length + 1).padStart(4, '0')}`,
      vehicleId: alert.vehicleId,
      alertId: alert.id,
      title: `检查${alert.componentName}`,
      status: '待派发',
      componentId: alert.componentId,
      componentName: alert.componentName,
      timing: repairTiming(alert.level),
    }
    return appendAudit({
      ...dataset,
      alerts: dataset.alerts.map((item) => item.id === alertId ? { ...item, status: '处置中' } : item),
      workOrders: [...dataset.workOrders, order],
    }, { action: '确认预警', operator, target: alert.id })
  }

  const conclusion = options?.conclusion?.trim() ?? ''
  const completedOrder = dataset.workOrders.some((item) => item.alertId === alert.id && item.status === '已完成')
  if (!conclusion && !completedOrder) return dataset
  if (alert.level === '紧急' && !options?.confirmed) return dataset
  return appendAudit({
    ...dataset,
    alerts: dataset.alerts.map((item) => item.id === alertId ? { ...item, status: '已关闭' } : item),
  }, { action: '关闭预警', operator, target: `${alert.id}${conclusion ? `：${conclusion}` : ''}` })
}
