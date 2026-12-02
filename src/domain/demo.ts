export type HealthLevel = 'A' | 'B' | 'C' | 'D'
export type AlertLevel = '提示' | '注意' | '警告' | '紧急'
export type ScenarioId = '正常训练' | '负重轮轴承渐变退化' | '振动传感器异常'
export type DiagnosisKind = '部件退化' | '传感器异常' | '未见明确故障'
export type DemoRole = '使用分队' | '修理分队' | '装备机关' | '科研人员' | '系统管理员' | '安全保密管理员' | '安全审计员'
export type ConclusionType = '确定' | '疑似' | '传感器异常'
export type RepairLevel = '分队级' | '中继级' | '基地级'
export type RepairTiming = '立即' | '任务间隙' | '计划修理'

export interface VehicleType {
  id: string
  name: string
  category: string
}

export interface Vehicle {
  id: string
  code: string
  name: string
  typeId: string
  unitName: string
  status: '任务中' | '待命' | '检修中'
  healthScore: number
  healthLevel: HealthLevel
  scenarioId: ScenarioId
  categoryLabel: string
  location: string
  taskEnvironment: string
}

export interface Mission {
  id: string
  vehicleId: string
  profile: string
  startedAt: string
  status: '已完成' | '进行中'
}

export interface DataBatch {
  id: string
  vehicleId: string
  missionId: string
  qualityScore: number
  operatingMode: string
  scenarioId: ScenarioId
  componentId: string
}

export interface SubsystemScore {
  id: string
  name: string
  score: number
  contribution: number
}

export interface HealthFactor {
  name: string
  contribution: number
}

export interface Assessment {
  id: string
  vehicleId: string
  dataBatchId: string
  score: number
  level: HealthLevel
  confidence: number
  scenarioId: ScenarioId
  subsystemScores: SubsystemScore[]
  factors: HealthFactor[]
}

export interface Diagnosis {
  id: string
  vehicleId: string
  missionId: string
  componentId: string
  componentName: string
  dataBatchId: string
  scenarioId: ScenarioId
  kind: DiagnosisKind
  conclusion: string
  confidence: number
  faultMode: string
  locationLevel: '部件' | '最小更换单元'
  conclusionType: ConclusionType
  evidence: string[]
  recommendedChecks: string[]
}

export interface Prediction {
  id: string
  vehicleId: string
  missionId: string
  dataBatchId: string
  componentId: string
  componentName: string
  scenarioId: ScenarioId
  remainingHours: number
  lowerBound: number
  upperBound: number
  applicable: boolean
  pauseReason: string
  confidence: number
}

export interface Alert {
  id: string
  vehicleId: string
  missionId: string
  dataBatchId: string
  componentId: string
  componentName: string
  scenarioId: ScenarioId
  level: AlertLevel
  title: string
  status: '待确认' | '处置中' | '已关闭'
  triggerEvidence: string
  remainingMotoHours: number
  remainingMissions: number
  leadTimeNote: string
}

export interface WorkOrder {
  id: string
  vehicleId: string
  alertId: string
  title: string
  status: '待派发' | '执行中' | '已完成'
  componentId: string
  componentName: string
  timing: RepairTiming
}

export type DataModality = '人工记录' | '照片' | '声音' | '车载总线' | '传感器' | '故障码'

export interface IngestionRecord {
  id: string
  vehicleId: string
  sourceType: '人工多模态' | '周期同步'
  modalities: DataModality[]
  collectedAt: string
  operatorOpinion?: string
  syncIntervalMinutes?: 60
  status: '已入库' | '待复核'
}

export interface SparePart {
  id: string
  name: string
  componentName: string
  stock: number
  leadTimeDays: number
}

export interface MaintenanceFeedback {
  id: string
  workOrderId: string
  vehicleId: string
  conclusion: string
  actualHours: number
  verifiedScore: number
}

export interface TrainingSample {
  id: string
  vehicleId: string
  sourceRecordId: string
  modality: DataModality
  label: string
  reviewStatus: '待审核' | '已审核'
}

export interface KnowledgeEntry {
  id: string
  title: string
  componentName: string
  symptom: string
  conclusion: string
  recommendedChecks: string[]
  keywords: string[]
  sourceTitle: string
  location: string
  evidenceExcerpt: string
  appliesToEnvironment?: string
  version: string
  reviewStatus: '待审核' | '已审核'
  sourceRecordIds: string[]
}

export interface ModelArtifact {
  id: string
  name: string
  modelType: '健康评估' | '故障诊断' | '异响识别'
  version: string
  status: '候选' | '已发布' | '已归档'
  applicableScope: string
  reviewedSampleCount: number
  evaluationPassed: boolean
  metrics: { accuracy: number; recall: number; falseAlarmRate: number }
  driftLevel: '稳定' | '关注' | '告警'
  isMock: true
}

export interface ModelAuditEvent {
  id: string
  modelId: string
  action: '发布' | '回滚'
  operator: string
  reason: string
  createdAt: string
}

export interface ModelRun {
  id: string
  vehicleId: string
  dataBatchId: string
  modelName: string
  modelVersion: string
  confidence: number
  evidence: string[]
  isMock: true
}

export interface TelemetryPoint {
  id: number
  vehicleId: string
  dataBatchId: string
  metric: string
  timestamp: number
  value: number
}

export interface VehicleComponentState {
  vehicleId: string
  id: string
  name: string
  subsystemId: string
  subsystemName: string
  weight: number
  critical: boolean
  score: number
}

export interface Organization {
  id: string
  name: string
  code: string
  equipmentCount: number
  status: '启用' | '停用'
}

export interface Account {
  id: string
  name: string
  role: DemoRole
  organization: string
  lastActive: string
  status: '正常' | '锁定'
}

export interface DataSource {
  id: string
  name: string
  protocol: string
  interval: string
  lastSync: string
  status: '正常' | '关注'
}

export interface AuditEvent {
  id: string
  action: string
  operator: string
  target: string
  createdAt: string
  result: '成功' | '拒绝'
}

export interface DemoSettings {
  syncIntervalMinutes: number
  rawRetentionDays: number
  resultRetentionDays: number
  alertThreshold: number
  diagnosisCertaintyThreshold: number | null
  auditEnabled: boolean
  offlineMode: boolean
}

export interface ReportAmendment {
  vehicleId: string
  judgmentText: string
  operator: string
  amendedAt: string
}

export interface DemoDataset {
  vehicleTypes: VehicleType[]
  vehicles: Vehicle[]
  missions: Mission[]
  dataBatches: DataBatch[]
  assessments: Assessment[]
  diagnoses: Diagnosis[]
  predictions: Prediction[]
  alerts: Alert[]
  workOrders: WorkOrder[]
  ingestionRecords: IngestionRecord[]
  spareParts: SparePart[]
  maintenanceFeedback: MaintenanceFeedback[]
  trainingSamples: TrainingSample[]
  knowledgeEntries: KnowledgeEntry[]
  modelArtifacts: ModelArtifact[]
  modelAuditEvents: ModelAuditEvent[]
  modelRuns: ModelRun[]
  telemetry: TelemetryPoint[]
  vehicleComponents: VehicleComponentState[]
  organizations: Organization[]
  accounts: Account[]
  dataSources: DataSource[]
  settings: DemoSettings
  auditEvents: AuditEvent[]
  reportAmendments: ReportAmendment[]
}
