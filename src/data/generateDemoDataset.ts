import type {
  Alert,
  AlertLevel,
  Assessment,
  DataBatch,
  DemoDataset,
  Diagnosis,
  DiagnosisKind,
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
import { createDemoAdministration } from '../domain/administration.ts'
import { REPORT_SAMPLE_VEHICLE_ID } from '../domain/healthReport.ts'
import { checksForComponent, classifyDiagnosis } from '../domain/diagnosisRules.ts'
import { aggregateHealth, componentScoresFor, healthComponentCatalog } from '../domain/healthScore.ts'
import { predictRemainingLife } from '../domain/lifePrediction.ts'
import { sampleMetricValue } from '../domain/monitoring.ts'
import {
  batchQuality,
  BEARING_COMPONENT_ID,
  BEARING_COMPONENT_NAME,
  componentFor,
  healthLevel,
  normalHealthScore,
  operatingModeFor,
  scenarioForVehicleIndex,
  SENSOR_COMPONENT_ID,
  SENSOR_COMPONENT_NAME,
} from '../domain/scenarios.ts'

const vehicleTypeSeeds = [
  ['VT-TANK', '装甲平台一型', '主战坦克'],
  ['VT-IFV', '装甲平台二型', '步兵战车'],
  ['VT-APC', '装甲平台三型', '装甲输送车'],
  ['VT-SPA', '装甲平台四型', '自行火炮'],
] as const

const profiles = ['平原机动', '复杂地形', '高负荷训练', '低速巡检', '驻车值守']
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

function aggregateFromCycle(scenarioId: Vehicle['scenarioId'], cycle: number, cycleCount: number, normalScore: number, qualityScore: number) {
  return aggregateHealth(componentScoresFor({ scenarioId, cycle, cycleCount, normalScore }), qualityScore)
}

export function generateDemoDataset(seed = 20261201): DemoDataset {
  const random = createRandom(seed)
  const vehicleTypes: VehicleType[] = vehicleTypeSeeds.map(([id, name, category]) => ({
    id,
    name,
    category,
  }))

  const draftedVehicles: Vehicle[] = Array.from({ length: 40 }, (_, index) => {
    const type = vehicleTypes[Math.floor(index / 10)]
    const scenarioId = scenarioForVehicleIndex(index)
    const serial = String((index % 10) + 1).padStart(2, '0')
    const scenarioLabel = scenarioId === '负重轮轴承渐变退化' ? '（轴承退化）' : scenarioId === '振动传感器异常' ? '（传感器异常）' : ''
    const reportSample = index === 4
    return {
      id: `VEH-${String(index + 1).padStart(3, '0')}`,
      code: reportSample ? '0426' : `ZJ-${type.id.slice(3)}-${serial}`,
      name: reportSample ? '04A履带步兵战车' : `${type.name}-${serial}${scenarioLabel}`,
      typeId: type.id,
      unitName: `第${index % 4 + 1}装备保障分队`,
      status: index % 9 === 0 ? '检修中' : index % 3 === 0 ? '任务中' : '待命',
      healthScore: 0,
      healthLevel: 'C',
      scenarioId,
      categoryLabel: reportSample ? 'ZBD-04A履带步兵战车' : type.category,
      location: reportSample ? '一号保障区' : '未填写',
      taskEnvironment: reportSample ? '高原、高粉尘' : '未填写',
    }
  })

  const missions: Mission[] = Array.from({ length: 200 }, (_, index) => ({
    id: `MIS-${String(index + 1).padStart(4, '0')}`,
    vehicleId: draftedVehicles[index % draftedVehicles.length].id,
    profile: profiles[index % profiles.length],
    startedAt: new Date(Date.UTC(2026, 10, 1 + (index % 28), 2 + (index % 12))).toISOString(),
    status: index >= 192 ? '进行中' : '已完成',
  }))

  const cycleCount = missions.length / draftedVehicles.length
  const dataBatches: DataBatch[] = missions.map((mission, index) => {
    const vehicleIndex = index % draftedVehicles.length
    const vehicle = draftedVehicles[vehicleIndex]
    const cycle = Math.floor(index / draftedVehicles.length)
    return {
      id: `BAT-${String(index + 1).padStart(4, '0')}`,
      vehicleId: mission.vehicleId,
      missionId: mission.id,
      qualityScore: batchQuality(vehicle.scenarioId, random()),
      operatingMode: operatingModeFor(vehicle.scenarioId, vehicleIndex, cycle),
      scenarioId: vehicle.scenarioId,
      componentId: componentFor(vehicle.scenarioId, index).id,
    }
  })

  const assessments: Assessment[] = dataBatches.map((batch, index) => {
    const vehicleIndex = index % draftedVehicles.length
    const vehicle = draftedVehicles[vehicleIndex]
    const cycle = Math.floor(index / draftedVehicles.length)
    const health = aggregateFromCycle(vehicle.scenarioId, cycle, cycleCount, normalHealthScore(vehicleIndex), batch.qualityScore)
    return {
      id: `ASM-${String(index + 1).padStart(4, '0')}`,
      vehicleId: batch.vehicleId,
      dataBatchId: batch.id,
      score: health.score,
      level: health.level,
      confidence: health.confidence,
      scenarioId: vehicle.scenarioId,
      subsystemScores: health.subsystemScores,
      factors: health.factors,
    }
  })

  const vehicles: Vehicle[] = draftedVehicles.map((vehicle) => {
    const latest = assessments.filter((item) => item.vehicleId === vehicle.id).at(-1)
    const score = latest?.score ?? normalHealthScore(0)
    return { ...vehicle, healthScore: score, healthLevel: healthLevel(score) }
  })

  let diagnoses: Diagnosis[] = Array.from({ length: 100 }, (_, index) => {
    const mission = missions[index]
    const batch = dataBatches[index]
    const vehicle = vehicles.find((item) => item.id === mission.vehicleId)
    if (!vehicle) throw new Error(`未找到装备：${mission.vehicleId}`)
    const reportSample = vehicle.id === REPORT_SAMPLE_VEHICLE_ID
    const sensorLike = !reportSample && vehicle.scenarioId === '正常训练' && index % 5 === 0
    const component = reportSample
      ? { id: 'CMP-VEHICLE', name: '整车' }
      : sensorLike ? { id: SENSOR_COMPONENT_ID, name: SENSOR_COMPONENT_NAME } : componentFor(vehicle.scenarioId, index)
    const kind: DiagnosisKind = reportSample
      ? '未见明确故障'
      : vehicle.scenarioId === '振动传感器异常' || sensorLike ? '传感器异常' : '部件退化'
    const conclusion = reportSample
      ? '最近一次健康判断未登记异常事项'
      : vehicle.scenarioId === '振动传感器异常'
        ? '疑似振动传感器信号中断，不能判定为部件故障'
        : vehicle.scenarioId === '负重轮轴承渐变退化'
          ? `${BEARING_COMPONENT_NAME}存在渐变退化征兆`
          : sensorLike
            ? '疑似传感器信号异常'
            : `${component.name}存在退化征兆`
    const confidence = vehicle.scenarioId === '振动传感器异常' ? 0.46 : vehicle.scenarioId === '负重轮轴承渐变退化' ? 0.86 : round(0.68 + random() * 0.3, 2)
    return {
      id: `DIA-${String(index + 1).padStart(4, '0')}`,
      vehicleId: vehicle.id,
      missionId: mission.id,
      dataBatchId: batch.id,
      componentId: component.id,
      componentName: component.name,
      scenarioId: vehicle.scenarioId,
      kind,
      conclusion,
      confidence,
      faultMode: reportSample ? '未见异常' : kind === '传感器异常' ? '信号中断' : '渐变退化',
      locationLevel: component.id === BEARING_COMPONENT_ID ? '最小更换单元' : '部件',
      conclusionType: classifyDiagnosis(kind, confidence, null),
      evidence: [`数据批次 ${batch.id}`, `${batch.operatingMode}工况`, `数据质量 ${batch.qualityScore}`],
      recommendedChecks: [],
    }
  })

  const predictions: Prediction[] = Array.from({ length: 80 }, (_, index) => {
    const mission = missions[index]
    const batch = dataBatches[index]
    const vehicle = vehicles.find((item) => item.id === mission.vehicleId)
    if (!vehicle) throw new Error(`未找到装备：${mission.vehicleId}`)
    const component = componentFor(vehicle.scenarioId, index)
    const vehicleIndex = vehicles.findIndex((item) => item.id === vehicle.id)
    const series = Array.from({ length: cycleCount }, (_, cycle) => componentScoresFor({
      scenarioId: vehicle.scenarioId,
      cycle,
      cycleCount,
      normalScore: normalHealthScore(vehicleIndex),
    }).find((item) => item.id === component.id)?.score ?? Number.NaN)
    const life = vehicle.scenarioId === '振动传感器异常' ? predictRemainingLife([]) : predictRemainingLife(series)
    return {
      id: `RUL-${String(index + 1).padStart(4, '0')}`,
      vehicleId: vehicle.id,
      missionId: mission.id,
      dataBatchId: batch.id,
      componentId: component.id,
      componentName: component.name,
      scenarioId: vehicle.scenarioId,
      remainingHours: life.remainingHours,
      lowerBound: life.lowerBound,
      upperBound: life.upperBound,
      applicable: life.applicable,
      pauseReason: life.applicable ? '' : '振动测点缺失或断线，暂停输出剩余寿命',
      confidence: life.confidence,
    }
  })

  const weightedComponents = healthComponentCatalog.filter((item) => item.weight > 0)
  const alerts: Alert[] = vehicles.map((vehicle, index) => {
    const batch = dataBatches.filter((item) => item.vehicleId === vehicle.id).at(-1)
    const mission = missions.find((item) => item.id === batch?.missionId)
    if (!batch || !mission) throw new Error(`未找到装备任务：${vehicle.id}`)
    const component = vehicle.scenarioId === '负重轮轴承渐变退化'
      ? healthComponentCatalog.find((item) => item.id === BEARING_COMPONENT_ID)
      : vehicle.scenarioId === '振动传感器异常'
        ? healthComponentCatalog.find((item) => item.id === SENSOR_COMPONENT_ID)
        : weightedComponents[index % weightedComponents.length]
    if (!component) throw new Error(`未找到部件：${vehicle.id}`)
    const diagnosis = diagnoses.find((item) => item.vehicleId === vehicle.id && item.componentId === component.id) ?? diagnoses.find((item) => item.vehicleId === vehicle.id)
    const prediction = predictions.find((item) => item.vehicleId === vehicle.id && item.componentId === component.id)
    const level: AlertLevel = vehicle.scenarioId === '振动传感器异常' ? '注意' : vehicle.healthScore < 60 ? '紧急' : vehicle.healthScore < 75 ? '警告' : vehicle.healthScore < 90 ? '注意' : '提示'
    return {
      id: `ALT-${String(index + 1).padStart(4, '0')}`,
      vehicleId: vehicle.id,
      missionId: mission.id,
      dataBatchId: batch.id,
      componentId: component.id,
      componentName: component.name,
      scenarioId: vehicle.scenarioId,
      level,
      title: vehicle.scenarioId === '振动传感器异常' ? '振动传感器信号异常' : `${component.name}健康风险`,
      status: '待确认',
      triggerEvidence: diagnosis?.conclusion ?? `${component.name}健康度变化`,
      remainingMotoHours: prediction?.applicable ? prediction.remainingHours : 0,
      remainingMissions: prediction?.applicable ? Math.max(0, Math.round(prediction.remainingHours / 10)) : 0,
      leadTimeNote: '演示场景可查看提前量；确认样本不足，不能作为表8验收结论',
    }
  })

  const workOrders: WorkOrder[] = []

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
      location: '状态检查卡/通用',
      evidenceExcerpt: `按检查卡复核${componentName}的监测参数与人工记录。`,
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
      location: '维修反馈汇编/通用',
      evidenceExcerpt: `${componentName}的维修反馈须经人工审核后才能作为依据。`,
      version: 'KB-2026.1',
      reviewStatus: componentIndex === 4 ? '待审核' : '已审核',
      sourceRecordIds: trainingSamples.slice(componentIndex * 2, componentIndex * 2 + 2).map((item) => item.sourceRecordId),
    },
  ] as KnowledgeEntry[])

  knowledgeEntries.push(
    {
      id: 'KB-011',
      title: '高原任务前应重点检查冷却、进气与燃油供给状态',
      componentName: '冷却与进气系统',
      symptom: '高原任务前检查',
      conclusion: '高原任务前应重点检查冷却、进气与燃油供给状态。',
      recommendedChecks: ['检查冷却液与散热器', '检查空气滤清器', '确认燃油供给状态'],
      keywords: ['高原', '冷却', '进气', '燃油'],
      sourceTitle: '履带式装备高原环境检查与保障要点',
      location: '任务前检查/冷却与进气系统',
      evidenceExcerpt: '进入高海拔地区前，应结合海拔、载荷和连续运行时长检查冷却液、散热器、空气滤清器及燃油供给状态。',
      appliesToEnvironment: '高原',
      version: 'KB-2026.1',
      reviewStatus: '已审核',
      sourceRecordIds: [],
    },
    {
      id: 'KB-012',
      title: '粉尘环境会缩短空气滤清器检查间隔',
      componentName: '进气系统',
      symptom: '高粉尘环境维护',
      conclusion: '粉尘环境会缩短空气滤清器检查间隔。',
      recommendedChecks: ['提高空气滤清器检查频次', '清洁并确认密封'],
      keywords: ['沙尘', '高粉尘', '空气滤清器'],
      sourceTitle: '装甲车辆沙尘环境维护作业卡',
      location: '第2节/进气系统',
      evidenceExcerpt: '沙尘和高粉尘条件下，应提高空气滤清器检查、清洁和密封性确认频次。',
      appliesToEnvironment: '高粉尘',
      version: 'KB-2026.1',
      reviewStatus: '已审核',
      sourceRecordIds: [],
    },
  )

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
    modelName: index % 2 === 0 ? '本地装备健康评估模型' : '本地异常诊断模型',
    modelVersion: index % 2 === 0 ? '0.1.1' : '0.1.0',
    confidence: round(0.8 + random() * 0.18, 2),
    evidence: [`数据批次 ${batch.id}`, `${batch.operatingMode}工况基线`, '最近 3 个任务周期趋势'],
    isMock: true,
  }))

  diagnoses = diagnoses.map((item) => ({
    ...item,
    recommendedChecks: checksForComponent(knowledgeEntries, item.componentName),
  }))

  const vehicleComponents = vehicles.flatMap((vehicle, index) => componentScoresFor({
    scenarioId: vehicle.scenarioId,
    cycle: cycleCount - 1,
    cycleCount,
    normalScore: normalHealthScore(index),
  }).map((component) => ({ vehicleId: vehicle.id, ...component })))

  const administration = createDemoAdministration()

  const telemetry: TelemetryPoint[] = Array.from({ length: 50_000 }, (_, index) => {
    const vehicleIndex = Math.floor(index / metrics.length) % vehicles.length
    const batchCycle = Math.floor(index / (vehicles.length * metrics.length)) % cycleCount
    const batch = dataBatches[vehicleIndex + batchCycle * vehicles.length]
    const metric = metrics[index % metrics.length]
    return {
      id: index + 1,
      vehicleId: batch.vehicleId,
      dataBatchId: batch.id,
      metric,
      timestamp: Date.UTC(2026, 10, 1) + index * 1_000,
      value: sampleMetricValue({
        metric,
        mode: batch.operatingMode,
        scenarioId: vehicles[vehicleIndex].scenarioId,
        cycle: batchCycle,
        cycleCount,
        noise: random() * 2 - 1,
      }),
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
    vehicleComponents,
    ...administration,
    reportAmendments: [],
  }
}
