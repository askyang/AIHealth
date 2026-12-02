import { appendAudit } from './audit.ts'
import type { AlertLevel, DemoDataset, Diagnosis, HealthLevel, KnowledgeEntry } from './demo.ts'
import { metricStatus } from './monitoring.ts'
import { healthLevel } from './scenarios.ts'

export const REPORT_SAMPLE_VEHICLE_ID = 'VEH-005'
export const REPORT_MODEL_VERSION = '0.1.1'

export interface ReportLedgerRow {
  id: string
  label: string
  value: string
  collectedAt: string
  source: string
  status: '正常' | '关注' | '异常' | '记录'
}

export interface ReportSystem {
  name: string
  score: number
  level: HealthLevel
}

export interface ReportAlert {
  id: string
  level: AlertLevel
  title: string
}

export interface ReportKnowledge {
  id: string
  title: string
  document: string
  location: string
  excerpt: string
}

export interface ReportReason {
  id: string
  text: string
}

export const SOURCE_PRIORITY_RULE = '只采用已审核知识。同一装备同时出现部件退化和传感器异常时，不合并成一条确定结论，两类依据并列保留，并交人工确认。'

export interface ReportCredibility {
  confidence: number
  confidenceText: string
  accuracyText: string
  sources: string[]
  conflictText: string
  missingText: string
  feedbackText: string
}

export interface HealthReport {
  vehicleId: string
  title: string
  generatedAt: string
  overview: {
    name: string
    category: string
    code: string
    location: string
    status: string
    healthScore: number
    healthLevel: HealthLevel
    unitName: string
    taskEnvironment: string
    operatingMode: string
    qualityScore: number | null
  }
  ledger: ReportLedgerRow[]
  systems: ReportSystem[]
  alerts: ReportAlert[]
  knowledge: ReportKnowledge[]
  knowledgeNotice: string
  riskLevel: '低' | '中' | '高'
  systemJudgment: string
  judgment: string
  reasons: ReportReason[]
  gaps: string[]
  lifeApplicable: boolean
  remainingHours: number | null
  lifeNote: string
  amendment: { operator: string; amendedAt: string } | null
  credibility: ReportCredibility
}

const metricUnits: Record<string, string> = {
  振动烈度: 'mm/s',
  机油温度: '℃',
  系统压力: 'MPa',
  母线电压: 'V',
  转速: 'r/min',
}

function formatTime(timestamp: number, withSeconds = false) {
  const date = new Date(timestamp)
  const pad = (value: number) => String(value).padStart(2, '0')
  const clock = `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}${withSeconds ? `:${pad(date.getUTCSeconds())}` : ''}`
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${clock}`
}

function latestAssessment(dataset: DemoDataset, vehicleId: string) {
  return dataset.assessments.filter((item) => item.vehicleId === vehicleId).at(-1)
}

function faultDiagnoses(diagnoses: Diagnosis[]) {
  return diagnoses.filter((item) => item.kind === '部件退化' || item.kind === '传感器异常')
}

export function buildHealthReport(dataset: DemoDataset, vehicleId: string): HealthReport {
  const vehicle = dataset.vehicles.find((item) => item.id === vehicleId)
  if (!vehicle) throw new Error(`未找到装备：${vehicleId}`)
  const assessment = latestAssessment(dataset, vehicleId)
  const diagnoses = dataset.diagnoses.filter((item) => item.vehicleId === vehicleId)
  const faults = faultDiagnoses(diagnoses)
  const sensorFault = faults.find((item) => item.kind === '传感器异常')
  const componentFault = faults.find((item) => item.kind === '部件退化')
  const openAlerts = dataset.alerts.filter((item) => item.vehicleId === vehicleId && item.status !== '已关闭')
  const prediction = dataset.predictions.filter((item) => item.vehicleId === vehicleId).sort((a, b) => Number(b.applicable) - Number(a.applicable) || a.remainingHours - b.remainingHours)[0]
  const points = dataset.telemetry.filter((item) => item.vehicleId === vehicleId)
  const latestBatch = dataset.dataBatches.filter((item) => item.vehicleId === vehicleId).at(-1)
  const completedMissions = dataset.missions.filter((item) => item.vehicleId === vehicleId && item.status === '已完成')
  const ledger = Object.keys(metricUnits).flatMap((metric) => {
    const latest = points.filter((item) => item.metric === metric).sort((a, b) => a.timestamp - b.timestamp).at(-1)
    if (!latest) return []
    const unit = metricUnits[metric]
    return [{
      id: `TEL-${latest.id}`,
      label: metric,
      value: `${latest.value} ${unit}`,
      collectedAt: formatTime(latest.timestamp),
      source: '对象台账',
      status: metricStatus(metric, latest.value, latestBatch?.operatingMode ?? '行进'),
    }]
  })
  if (completedMissions.length) {
    const latestMission = [...completedMissions].sort((a, b) => a.startedAt.localeCompare(b.startedAt)).at(-1)
    ledger.unshift({
      id: 'MIS-COUNT',
      label: '已完成任务',
      value: `${completedMissions.length} 次`,
      collectedAt: latestMission ? formatTime(Date.parse(latestMission.startedAt)) : '',
      source: '对象台账',
      status: '记录',
    })
  }
  const reviewed = dataset.knowledgeEntries.filter((item) => item.reviewStatus === '已审核')
  const environmentEntries = reviewed.filter((item) => item.appliesToEnvironment && vehicle.taskEnvironment.includes(item.appliesToEnvironment))
  const componentNames = new Set(faults.map((item) => item.componentName))
  const componentEntries = reviewed.filter((item) => !item.appliesToEnvironment && componentNames.has(item.componentName))
  const knowledge = uniqueKnowledge([...environmentEntries, ...componentEntries]).map((item) => ({
    id: item.id,
    title: item.title,
    document: item.sourceTitle,
    location: item.location,
    excerpt: item.evidenceExcerpt,
  }))
  const gaps = [
    '缺少该型装备授权维护周期与临界阈值',
    '缺少该车近期滤清器压差数据',
  ]
  if (vehicle.taskEnvironment === '未填写') gaps.push('任务环境未填写，不能按特定环境给出检查结论')
  const reasons: ReportReason[] = []
  if (!componentFault && !sensorFault) reasons.push({ id: 'STA-NORMAL', text: '台账显示当前状态正常且最近一次健康判断未登记异常事项。' })
  if (sensorFault) reasons.push({ id: sensorFault.id, text: sensorFault.conclusion })
  if (componentFault) reasons.push({ id: componentFault.id, text: componentFault.conclusion })
  for (const item of knowledge) reasons.push({ id: item.id, text: item.title })
  for (const alert of openAlerts) reasons.push({ id: alert.id, text: alert.title })

  const missingCycle = gaps.some((item) => item.includes('授权维护周期'))
  const missingFilter = gaps.some((item) => item.includes('滤清器压差'))
  const harshEnvironment = vehicle.taskEnvironment.includes('高原') || vehicle.taskEnvironment.includes('高粉尘')
  const sentences: string[] = []
  if (!sensorFault && !componentFault && harshEnvironment && missingCycle && missingFilter) {
    sentences.push('当前台账未记录已发生故障，但在执行高原或高粉尘任务前仍需完成专项检查；授权维护周期和该车近期滤清器压差数据尚未取得，不能据此认定可无条件出动。')
  } else {
    if (sensorFault) sentences.push('疑似振动传感器信号中断，不能判定为部件故障。')
    else if (!componentFault) sentences.push('当前台账未记录已发生故障。')
    else sentences.push(componentFault.conclusion.endsWith('。') ? componentFault.conclusion : `${componentFault.conclusion}。`)
    if (harshEnvironment) sentences.push('在执行高原或高粉尘任务前仍需完成专项检查。')
    if (vehicle.taskEnvironment === '未填写') sentences.push('任务环境未填写，不能按特定环境给出检查结论。')
    if (missingCycle && missingFilter) sentences.push('授权维护周期和该车近期滤清器压差数据尚未取得，不能据此认定可无条件出动。')
    else if (gaps.length) sentences.push('现有数据存在缺口，不能据此认定可无条件出动。')
  }
  const systemJudgment = sentences.join('')
  const amendment = dataset.reportAmendments.find((item) => item.vehicleId === vehicleId) ?? null
  const urgent = openAlerts.some((item) => item.level === '紧急') || assessment?.level === 'D'
  const riskLevel = componentFault && urgent ? '高' : gaps.length || sensorFault || knowledge.length || componentFault ? '中' : '低'
  const generatedAt = points.length ? formatTime(Math.max(...points.map((item) => item.timestamp)), true) : '2026-12-02 00:00:00'
  const lifeApplicable = Boolean(prediction?.applicable) && !sensorFault
  const feedback = dataset.trainingSamples.find((item) => item.vehicleId === vehicleId && item.label === '专家改正，待反哺')
  const sources = [
    ...(ledger.length ? ['对象台账'] : []),
    ...knowledge.map((item) => `${item.id} ${item.document} / ${item.location}`),
  ]
  const credibility: ReportCredibility = {
    confidence: assessment?.confidence ?? 0,
    confidenceText: `本次判断置信度 ${Math.round((assessment?.confidence ?? 0) * 100)}%，已按数据质量校正。置信度只说明这次计算有多稳。`,
    accuracyText: '准确度未确认。模型档案中的演示占位准确率不能当作本次结论的准确度。',
    sources: sources.length ? sources : ['已审核知识库没有对应依据'],
    conflictText: sensorFault && componentFault
      ? `来源冲突：${sensorFault.id} 与 ${componentFault.id} 不能合并成确定故障。${SOURCE_PRIORITY_RULE}`
      : `本次没有来源冲突。${SOURCE_PRIORITY_RULE}`,
    missingText: gaps.length
      ? `信息不足，不给出可无条件出动的结论。待补充：${gaps.join('；')}。`
      : '当前没有登记数据缺口。',
    feedbackText: feedback
      ? `专家已改正判断。样本 ${feedback.id} 为待审核，只供后续训练，不改写台账、知识和现网模型。`
      : '尚未录入专家改正。改正后形成待审核样本，不立即改变现网模型。',
  }

  return {
    vehicleId,
    title: `${vehicle.categoryLabel}健康分析报告`,
    generatedAt,
    overview: {
      name: vehicle.name,
      category: vehicle.categoryLabel,
      code: vehicle.code,
      location: vehicle.location,
      status: vehicle.scenarioId === '正常训练' && vehicle.status !== '检修中' ? '状态正常' : vehicle.status,
      healthScore: assessment?.score ?? vehicle.healthScore,
      healthLevel: assessment?.level ?? vehicle.healthLevel,
      unitName: vehicle.unitName,
      taskEnvironment: vehicle.taskEnvironment,
      operatingMode: latestBatch?.operatingMode ?? '未记录',
      qualityScore: latestBatch?.qualityScore ?? null,
    },
    ledger,
    systems: (assessment?.subsystemScores ?? []).map((item) => ({ name: item.name, score: item.score, level: healthLevel(item.score) })),
    alerts: openAlerts.map((item) => ({ id: item.id, level: item.level, title: item.title })),
    knowledge,
    knowledgeNotice: knowledge.length ? '' : '已审核知识库没有对应依据',
    riskLevel,
    systemJudgment,
    judgment: amendment?.judgmentText ?? systemJudgment,
    reasons,
    gaps,
    lifeApplicable,
    remainingHours: lifeApplicable ? prediction?.remainingHours ?? null : null,
    lifeNote: lifeApplicable ? `剩余 ${prediction?.remainingHours} 摩托小时，区间 ${prediction?.lowerBound}–${prediction?.upperBound}` : (prediction?.pauseReason || '寿命未输出'),
    amendment: amendment ? { operator: amendment.operator, amendedAt: amendment.amendedAt } : null,
    credibility,
  }
}

function uniqueKnowledge(entries: KnowledgeEntry[]) {
  return entries.filter((item, index) => entries.findIndex((other) => other.id === item.id) === index)
}

export function recordReportGenerated(dataset: DemoDataset, vehicleId: string, operator: string): DemoDataset {
  const artifact = dataset.modelArtifacts.find((item) => item.version === REPORT_MODEL_VERSION && item.modelType === '健康评估')
  if (!artifact) throw new Error('模型档案中没有报告使用的版本')
  const batch = dataset.dataBatches.filter((item) => item.vehicleId === vehicleId).at(-1)
  const assessment = latestAssessment(dataset, vehicleId)
  return appendAudit({
    ...dataset,
    modelRuns: [...dataset.modelRuns, {
      id: `AIR-RPT-${String(dataset.modelRuns.length + 1).padStart(4, '0')}`,
      vehicleId,
      dataBatchId: batch?.id ?? dataset.dataBatches[0].id,
      modelName: artifact.name,
      modelVersion: artifact.version,
      confidence: assessment?.confidence ?? 0,
      evidence: ['台账事实', '知识库依据', '分析判断'],
      isMock: true,
    }],
  }, { action: '生成报告', operator, target: vehicleId })
}

export function amendHealthReport(dataset: DemoDataset, vehicleId: string, judgmentText: string, operator: string): DemoDataset {
  const text = judgmentText.trim()
  if (!text) return dataset
  const sampleId = `SMP-EXP-${vehicleId}`
  return appendAudit({
    ...dataset,
    reportAmendments: [
      ...dataset.reportAmendments.filter((item) => item.vehicleId !== vehicleId),
      { vehicleId, judgmentText: text, operator, amendedAt: '2026-12-02T03:00:00.000Z' },
    ],
    trainingSamples: [
      ...dataset.trainingSamples.filter((item) => item.id !== sampleId),
      { id: sampleId, vehicleId, sourceRecordId: vehicleId, modality: '人工记录', label: '专家改正，待反哺', reviewStatus: '待审核' },
    ],
  }, { action: '改正报告', operator, target: vehicleId })
}
