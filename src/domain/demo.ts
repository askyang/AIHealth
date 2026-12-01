export type HealthLevel = 'A' | 'B' | 'C' | 'D'
export type AlertLevel = '提示' | '注意' | '警告' | '紧急'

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
}

export interface Assessment {
  id: string
  vehicleId: string
  dataBatchId: string
  score: number
  level: HealthLevel
  confidence: number
}

export interface Diagnosis {
  id: string
  vehicleId: string
  missionId: string
  componentName: string
  conclusion: string
  confidence: number
}

export interface Prediction {
  id: string
  vehicleId: string
  componentName: string
  remainingHours: number
  lowerBound: number
  upperBound: number
}

export interface Alert {
  id: string
  vehicleId: string
  level: AlertLevel
  title: string
  status: '待确认' | '处置中' | '已关闭'
}

export interface WorkOrder {
  id: string
  vehicleId: string
  alertId: string
  title: string
  status: '待派发' | '执行中' | '已完成'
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
}
