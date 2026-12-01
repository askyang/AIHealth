import type {
  Alert,
  AlertLevel,
  Assessment,
  DataBatch,
  DemoDataset,
  Diagnosis,
  HealthLevel,
  IngestionRecord,
  KnowledgeEntry,
  MaintenanceFeedback,
  Mission,
  ModelRun,
  ModelArtifact,
  ModelAuditEvent,
  Prediction,
  TelemetryPoint,
  TrainingSample,
  Vehicle,
  VehicleType,
  WorkOrder,
  SparePart,
} from '../domain/demo.ts'

const vehicleTypeSeeds = [
  ['VT-TANK', '装甲平台一型', '主战坦克'],
  ['VT-IFV', '装甲平台二型', '步兵战车'],
  ['VT-APC', '装甲平台三型', '装甲输送车'],
  ['VT-SPA', '装甲平台四型', '自行火炮'],
] as const

const profiles = ['平原机动', '复杂地形', '高负荷训练', '低速巡检', '驻车值守']
const operatingModes = ['起动', '怠速', '行进', '负荷', '停机']
const components = ['负重轮轴承', '变速箱', '蓄电池', '液压泵', '发动机']
const metrics = ['振动烈度', '机油温度', '系统压力', '母线电压', '转速']

function createRandom(seed: number) {
  let value = seed >>> 0
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0
    return value / 0x1_0000_0000
  }
}

function round(value: number, digits = 1) {
  const scale = 10 ** digits
  return Math.round(value * scale) / scale
}

function healthLevel(score: number): HealthLevel {
  if (score >= 90) return 'A'
  if (score >= 75) return 'B'
  if (score >= 60) return 'C'
  return 'D'
}

export function generateDemoDataset(seed = 20261201): DemoDataset {
  const random = createRandom(seed)
  const vehicleTypes: VehicleType[] = vehicleTypeSeeds.map(([id, name, category]) => ({
    id,
    name,
    category,
  }))

  const vehicles: Vehicle[] = Array.from({ length: 40 }, (_, index) => {
    const type = vehicleTypes[Math.floor(index / 10)]
    const score = round(58 + random() * 41)
    return {
      id: `VEH-${String(index + 1).padStart(3, '0')}`,
      code: `ZJ-${type.id.slice(3)}-${String((index % 10) + 1).padStart(2, '0')}`,
      name: `${type.name}-${String((index % 10) + 1).padStart(2, '0')}`,
      typeId: type.id,
      unitName: `第${index % 4 + 1}装备保障分队`,
      status: index % 9 === 0 ? '检修中' : index % 3 === 0 ? '任务中' : '待命',
      healthScore: score,
      healthLevel: healthLevel(score),
    }
  })

  const missions: Mission[] = Array.from({ length: 200 }, (_, index) => ({
    id: `MIS-${String(index + 1).padStart(4, '0')}`,
    vehicleId: vehicles[index % vehicles.length].id,
    profile: profiles[index % profiles.length],
    startedAt: new Date(Date.UTC(2026, 10, 1 + (index % 28), 2 + (index % 12))).toISOString(),
    status: index >= 192 ? '进行中' : '已完成',
  }))

  const dataBatches: DataBatch[] = missions.map((mission, index) => ({
    id: `BAT-${String(index + 1).padStart(4, '0')}`,
    vehicleId: mission.vehicleId,
    missionId: mission.id,
    qualityScore: round(82 + random() * 18),
    operatingMode: operatingModes[index % operatingModes.length],
  }))

  const assessments: Assessment[] = dataBatches.map((batch, index) => {
    const score = round(56 + random() * 43)
    return {
      id: `ASM-${String(index + 1).padStart(4, '0')}`,
      vehicleId: batch.vehicleId,
      dataBatchId: batch.id,
      score,
      level: healthLevel(score),
      confidence: round(0.78 + random() * 0.2, 2),
    }
  })

  const diagnoses: Diagnosis[] = Array.from({ length: 100 }, (_, index) => ({
    id: `DIA-${String(index + 1).padStart(4, '0')}`,
    vehicleId: missions[index].vehicleId,
    missionId: missions[index].id,
    componentName: components[index % components.length],
    conclusion: index % 5 === 0 ? '疑似传感器信号异常' : `${components[index % components.length]}存在退化征兆`,
    confidence: round(0.68 + random() * 0.3, 2),
  }))

  const predictions: Prediction[] = Array.from({ length: 80 }, (_, index) => {
    const remaining = Math.round(30 + random() * 270)
    return {
      id: `RUL-${String(index + 1).padStart(4, '0')}`,
      vehicleId: vehicles[index % vehicles.length].id,
      componentName: components[index % components.length],
      remainingHours: remaining,
      lowerBound: Math.round(remaining * 0.78),
      upperBound: Math.round(remaining * 1.24),
    }
  })

  const alertLevels: AlertLevel[] = ['提示', '注意', '警告', '紧急']
  const alerts: Alert[] = Array.from({ length: 100 }, (_, index) => ({
    id: `ALT-${String(index + 1).padStart(4, '0')}`,
    vehicleId: vehicles[index % vehicles.length].id,
    level: alertLevels[index % alertLevels.length],
    title: `${components[index % components.length]}健康风险`,
    status: Math.floor(index / vehicles.length) % 3 === 0 ? '待确认' : Math.floor(index / vehicles.length) % 3 === 1 ? '处置中' : '已关闭',
  }))

  const workOrders: WorkOrder[] = alerts.map((alert, index) => ({
    id: `WO-${String(index + 1).padStart(4, '0')}`,
    vehicleId: alert.vehicleId,
    alertId: alert.id,
    title: `检查${components[index % components.length]}`,
    status: alert.status === '已关闭' ? '已完成' : alert.status === '处置中' ? '执行中' : '待派发',
  }))

  const ingestionRecords: IngestionRecord[] = [
    ...Array.from({ length: 120 }, (_, index): IngestionRecord => ({
      id: `ING-M-${String(index + 1).padStart(4, '0')}`,
      vehicleId: vehicles[index % vehicles.length].id,
      sourceType: '人工多模态',
      modalities: index % 3 === 0 ? ['人工记录', '照片', '声音'] : index % 2 === 0 ? ['人工记录', '照片'] : ['人工记录', '声音'],
      collectedAt: new Date(Date.UTC(2026, 10, 1 + (index % 28), 1 + (index % 12))).toISOString(),
      operatorOpinion: index % 4 === 0 ? '行走部位出现间歇性异响，建议复核' : '人工巡检已完成，附现场判断意见',
      status: index % 7 === 0 ? '待复核' : '已入库',
    })),
    ...Array.from({ length: 200 }, (_, index): IngestionRecord => ({
      id: `ING-A-${String(index + 1).padStart(4, '0')}`,
      vehicleId: vehicles[index % vehicles.length].id,
      sourceType: '周期同步',
      modalities: ['车载总线', '传感器', '故障码'],
      collectedAt: new Date(Date.UTC(2026, 10, 1 + Math.floor(index / 24), index % 24)).toISOString(),
      syncIntervalMinutes: 60,
      status: index % 17 === 0 ? '待复核' : '已入库',
    })),
  ]

  const spareParts: SparePart[] = components.map((componentName, index) => ({
    id: `SP-${String(index + 1).padStart(3, '0')}`,
    name: `${componentName}维修组件`,
    componentName,
    stock: 4 + index * 2,
    leadTimeDays: 2 + index,
  }))

  const completedOrders = workOrders.filter((item) => item.status === '已完成')
  const maintenanceFeedback: MaintenanceFeedback[] = completedOrders.map((order, index) => ({
    id: `FB-${String(index + 1).padStart(4, '0')}`,
    workOrderId: order.id,
    vehicleId: order.vehicleId,
    conclusion: '已完成部件检查与修后验证，状态恢复稳定',
    actualHours: 2 + (index % 5),
    verifiedScore: round(78 + random() * 18),
  }))

  const trainingSamples: TrainingSample[] = ingestionRecords.slice(0, 80).map((record, index) => ({
    id: `SMP-${String(index + 1).padStart(4, '0')}`,
    vehicleId: record.vehicleId,
    sourceRecordId: record.id,
    modality: record.modalities[index % record.modalities.length],
    label: index % 4 === 0 ? '异响待确认' : '正常巡检样本',
    reviewStatus: index % 5 === 0 ? '待审核' : '已审核',
  }))

  const knowledgeEntries: KnowledgeEntry[] = components.flatMap((componentName, componentIndex) => [
    {
      id: `KB-${String(componentIndex * 2 + 1).padStart(3, '0')}`,
      title: `${componentName}异常征兆检查要点`,
      componentName,
      symptom: componentIndex === 0 ? '间歇性异响与振动升高' : `${componentName}监测参数偏离基线`,
      conclusion: `应先复核数据质量，再按状态检查卡确认${componentName}状态。`,
      recommendedChecks: ['确认人工记录与多模态附件完整', '复核最近三次任务趋势', '由维修人员执行实物检查'],
      keywords: [componentName, componentIndex === 0 ? '异响' : '异常', '检查', '健康'],
      sourceTitle: '装备状态检查卡',
      version: 'KB-2026.1',
      reviewStatus: '已审核',
      sourceRecordIds: ingestionRecords.filter((item) => item.vehicleId === vehicles[componentIndex].id).slice(0, 2).map((item) => item.id),
    },
    {
      id: `KB-${String(componentIndex * 2 + 2).padStart(3, '0')}`,
      title: `${componentName}维修反馈样例`,
      componentName,
      symptom: '维修前后状态对比',
      conclusion: `维修反馈可用于补充${componentName}知识，但必须经人工审核。`,
      recommendedChecks: ['核对工单与换件记录', '核对修后评分', '确认样本标签'],
      keywords: [componentName, '维修', '样本', '反馈'],
      sourceTitle: '维修反馈汇编',
      version: 'KB-2026.1',
      reviewStatus: componentIndex === 4 ? '待审核' : '已审核',
      sourceRecordIds: trainingSamples.slice(componentIndex * 2, componentIndex * 2 + 2).map((item) => item.sourceRecordId),
    },
  ] as KnowledgeEntry[])

  const modelArtifacts: ModelArtifact[] = [
    { id: 'MDL-HI-010', name: '本地装备健康评估模型', modelType: '健康评估', version: '0.1.0', status: '已归档', applicableScope: '四类装甲平台', reviewedSampleCount: 48, evaluationPassed: true, metrics: { accuracy: 0.82, recall: 0.79, falseAlarmRate: 0.12 }, driftLevel: '稳定', isMock: true },
    { id: 'MDL-HI-011', name: '本地装备健康评估模型', modelType: '健康评估', version: '0.1.1', status: '已发布', applicableScope: '四类装甲平台', reviewedSampleCount: 64, evaluationPassed: true, metrics: { accuracy: 0.86, recall: 0.83, falseAlarmRate: 0.09 }, driftLevel: '关注', isMock: true },
    { id: 'MDL-HI-020', name: '本地装备健康评估模型', modelType: '健康评估', version: '0.2.0-候选', status: '候选', applicableScope: '四类装甲平台', reviewedSampleCount: 72, evaluationPassed: true, metrics: { accuracy: 0.89, recall: 0.87, falseAlarmRate: 0.07 }, driftLevel: '稳定', isMock: true },
    { id: 'MDL-DIA-010', name: '本地异常诊断模型', modelType: '故障诊断', version: '0.1.0', status: '已发布', applicableScope: '动力、传动、行走系统', reviewedSampleCount: 58, evaluationPassed: true, metrics: { accuracy: 0.84, recall: 0.81, falseAlarmRate: 0.11 }, driftLevel: '稳定', isMock: true },
    { id: 'MDL-DIA-020', name: '本地异常诊断模型', modelType: '故障诊断', version: '0.2.0-候选', status: '候选', applicableScope: '动力、传动、行走系统', reviewedSampleCount: 18, evaluationPassed: false, metrics: { accuracy: 0.78, recall: 0.74, falseAlarmRate: 0.16 }, driftLevel: '告警', isMock: true },
    { id: 'MDL-AUD-001', name: '异响识别探索模型', modelType: '异响识别', version: '0.0.1-候选', status: '候选', applicableScope: '人工上报声音样本', reviewedSampleCount: 24, evaluationPassed: true, metrics: { accuracy: 0.76, recall: 0.72, falseAlarmRate: 0.18 }, driftLevel: '关注', isMock: true },
  ]

  const modelAuditEvents: ModelAuditEvent[] = [
    { id: 'AUD-MDL-0001', modelId: 'MDL-HI-011', action: '发布', operator: '模型管理员', reason: '候选评测通过并完成审批', createdAt: '2026-11-20T08:00:00.000Z' },
    { id: 'AUD-MDL-0002', modelId: 'MDL-DIA-010', action: '发布', operator: '模型管理员', reason: '诊断模型基线版本发布', createdAt: '2026-11-22T08:00:00.000Z' },
  ]

  const modelRuns: ModelRun[] = dataBatches.map((batch, index) => ({
    id: `AIR-${String(index + 1).padStart(4, '0')}`,
    vehicleId: batch.vehicleId,
    dataBatchId: batch.id,
    modelName: index % 2 === 0 ? '本地健康评估模型' : '本地异常诊断模型',
    modelVersion: index % 2 === 0 ? 'HI-3.2.6' : 'DIA-2.4.1',
    confidence: round(0.8 + random() * 0.18, 2),
    evidence: [`数据批次 ${batch.id}`, `${batch.operatingMode}工况基线`, '最近 3 个任务周期趋势'],
    isMock: true,
  }))

  const telemetry: TelemetryPoint[] = Array.from({ length: 50_000 }, (_, index) => {
    const vehicleIndex = Math.floor(index / metrics.length) % vehicles.length
    const batchCycle = Math.floor(index / (vehicles.length * metrics.length)) % profiles.length
    const batch = dataBatches[vehicleIndex + batchCycle * vehicles.length]
    const metric = metrics[index % metrics.length]
    const cycle = index % 250
    const degradation = Math.floor(index / 10_000) * 0.9
    return {
      id: index + 1,
      vehicleId: batch.vehicleId,
      dataBatchId: batch.id,
      metric,
      timestamp: Date.UTC(2026, 10, 1) + index * 1_000,
      value: round(45 + Math.sin(cycle / 18) * 8 + degradation + random() * 2.5, 2),
    }
  })

  return {
    vehicleTypes,
    vehicles,
    missions,
    dataBatches,
    assessments,
    diagnoses,
    predictions,
    alerts,
    workOrders,
    ingestionRecords,
    spareParts,
    maintenanceFeedback,
    trainingSamples,
    knowledgeEntries,
    modelArtifacts,
    modelAuditEvents,
    modelRuns,
    telemetry,
  }
}
