import type { DataModality, DemoDataset, ScenarioId } from './demo.ts'

export type CapabilityStatus = '可运行基线' | '规划能力'
export type SampleDatasetId = 'normal' | 'bearing' | 'sensor'

export interface AlgorithmCapability {
  id: string
  category: 'AI感知' | 'AI数据处理' | 'AI评价' | 'AI预测' | 'AI泛化' | 'AI知识'
  title: string
  status: CapabilityStatus
  method: string
  input: string
  output: string
  boundary: string
}

export interface SampleDatasetDefinition {
  id: SampleDatasetId
  name: string
  description: string
  scenarioId: ScenarioId
  expectedChange: string
}

export interface AlgorithmExperiment {
  sampleId: SampleDatasetId
  sampleName: string
  vehicleId: string
  vehicleName: string
  runId: string
  modelVersion: string
  operatingMode: string
  qualityScore: number
  healthScore: number
  healthLevel: string
  confidence: number
  diagnosis: string
  remainingHours: number | null
  lifeApplicable: boolean
  interval: string
  boundary: string
  inputs: {
    telemetryCount: number
    batchCount: number
    metricCount: number
    modalities: string[]
  }
  contributions: Array<{ name: string; weight: number; evidence: string }>
}

export const algorithmCapabilities: AlgorithmCapability[] = [
  {
    id: 'perception', category: 'AI感知', title: '强噪声故障特征提取', status: '可运行基线',
    method: '时域统计与工况阈值基线；TCN / 1D-CNN 接口待真实样本训练', input: '振动、异响、转速、负载',
    output: '异常特征强度、疑似部件、证据窗口', boundary: '当前可用训练样本量较少，模型仍处于初版验证阶段，识别准确率有待结合更多实装数据持续训练和验证。',
  },
  {
    id: 'fusion', category: 'AI数据处理', title: '多源时间对齐与融合', status: '可运行基线',
    method: '时间窗对齐、缺失掩码与数据质量加权', input: '振动、油液、总线、人工上报',
    output: '统一批次、质量评分、融合输入', boundary: '原始记录不改写；演示数据不等同于真实装备接入。',
  },
  {
    id: 'assessment', category: 'AI评价', title: '健康度量化评估', status: '可运行基线',
    method: '分系统加权、关键部件封顶与质量修正；预留 AHP / XGBoost 权重适配', input: '部件评分、工况、质量分',
    output: '整车健康度、等级、贡献因子', boundary: '当前权重是演示配置，尚未完成专家一致性检验。',
  },
  {
    id: 'prediction', category: 'AI预测', title: '小样本剩余寿命预测', status: '可运行基线',
    method: '退化趋势与残差区间基线；预留迁移学习和贝叶斯深度模型', input: '退化轨迹、工况、质量分',
    output: 'RUL 点估计、上下界、暂停原因', boundary: '测点缺失或传感器异常时暂停输出，不制造寿命数字。',
  },
  {
    id: 'generalization', category: 'AI泛化', title: '跨装备迁移与联邦建模', status: '规划能力',
    method: '域适配与联邦聚合架构', input: '多车型本地样本与模型更新',
    output: '本地更新、聚合轮次、适用范围', boundary: '当前仅展示技术路线，没有伪造训练轮次或提升指标。',
  },
  {
    id: 'knowledge', category: 'AI知识', title: '知识图谱与 RAG 问答', status: '规划能力',
    method: '已审核知识检索、故障树溯源与本地生成模型接口', input: '规程、维修记录、故障树、用户问题',
    output: '带出处回答、检查建议、报告草稿', boundary: '当前只使用已审核本地知识；无依据时拒答，生成内容不回写事实。',
  },
]

export const sampleDatasetCatalog: SampleDatasetDefinition[] = [
  { id: 'normal', name: 'A 正常训练基线', description: '稳定工况、多源数据完整，用于观察正常健康基线。', scenarioId: '正常训练', expectedChange: '健康度较高，寿命区间可用，无确定故障。' },
  { id: 'bearing', name: 'B 负重轮轴承渐变退化', description: '振动随任务周期增强，贯穿同一负重轮轴承。', scenarioId: '负重轮轴承渐变退化', expectedChange: '行动系统评分下降，轴承风险升高，剩余寿命缩短。' },
  { id: 'sensor', name: 'C 振动传感器异常', description: '缺测与信号异常，但没有充分部件故障证据。', scenarioId: '振动传感器异常', expectedChange: '数据质量与置信度下降，寿命预测暂停，不误判轴承故障。' },
]

function latest<T>(items: T[]) {
  return items.at(-1)
}

function sampleFor(sampleId: SampleDatasetId) {
  const sample = sampleDatasetCatalog.find((item) => item.id === sampleId)
  if (!sample) throw new Error(`未知样例：${sampleId}`)
  return sample
}

function contributionFor(scenarioId: ScenarioId, qualityScore: number) {
  if (scenarioId === '负重轮轴承渐变退化') return [
    { name: '振动退化特征', weight: 42, evidence: '同一部件振动随任务周期持续增强' },
    { name: '工况修正', weight: 18, evidence: '按负荷工况使用对应阈值' },
    { name: '历史趋势', weight: 24, evidence: '最近任务周期呈单调退化' },
    { name: '数据质量', weight: 16, evidence: `最近批次质量 ${qualityScore} 分` },
  ]
  if (scenarioId === '振动传感器异常') return [
    { name: '信号完整性', weight: 38, evidence: '存在缺测、突跳或信号中断' },
    { name: '多源一致性', weight: 27, evidence: '其他数据源未形成一致部件故障证据' },
    { name: '工况修正', weight: 15, evidence: '按当前工况复核阈值' },
    { name: '数据质量', weight: 20, evidence: `最近批次质量 ${qualityScore} 分` },
  ]
  return [
    { name: '多源稳定性', weight: 34, evidence: '关键指标位于对应工况基线范围' },
    { name: '分系统健康', weight: 28, evidence: '各分系统未出现显著短板' },
    { name: '历史趋势', weight: 22, evidence: '最近任务周期无持续退化' },
    { name: '数据质量', weight: 16, evidence: `最近批次质量 ${qualityScore} 分` },
  ]
}

export function buildAlgorithmExperiment(dataset: DemoDataset, sampleId: SampleDatasetId): AlgorithmExperiment {
  const sample = sampleFor(sampleId)
  const vehicle = dataset.vehicles.find((item) => item.scenarioId === sample.scenarioId)
  if (!vehicle) throw new Error(`样例没有对应装备：${sample.name}`)
  const batches = dataset.dataBatches.filter((item) => item.vehicleId === vehicle.id)
  const batch = latest(batches)
  const assessment = latest(dataset.assessments.filter((item) => item.vehicleId === vehicle.id))
  const diagnosis = latest(dataset.diagnoses.filter((item) => item.vehicleId === vehicle.id))
  const prediction = latest(dataset.predictions.filter((item) => item.vehicleId === vehicle.id))
  const modelRun = latest(dataset.modelRuns.filter((item) => item.vehicleId === vehicle.id))
  const telemetry = dataset.telemetry.filter((item) => item.vehicleId === vehicle.id)
  if (!batch || !assessment || !diagnosis || !prediction) throw new Error(`样例链路不完整：${sample.name}`)
  const metricCount = new Set(telemetry.map((item) => item.metric)).size
  const lifeApplicable = prediction.applicable
  return {
    sampleId,
    sampleName: sample.name,
    vehicleId: vehicle.id,
    vehicleName: vehicle.name,
    runId: modelRun?.id ?? `RUN-${vehicle.id}`,
    modelVersion: modelRun?.modelVersion ?? '演示基线',
    operatingMode: batch.operatingMode,
    qualityScore: batch.qualityScore,
    healthScore: assessment.score,
    healthLevel: assessment.level,
    confidence: assessment.confidence,
    diagnosis: diagnosis.conclusion,
    remainingHours: lifeApplicable ? prediction.remainingHours : null,
    lifeApplicable,
    interval: lifeApplicable ? `${prediction.lowerBound}-${prediction.upperBound} 摩托小时` : '暂停输出',
    boundary: lifeApplicable ? '本次结果为演示基线辅助判断，需结合人工检测和保障规程确认。' : (prediction.pauseReason || '传感器异常，寿命预测暂停。'),
    inputs: {
      telemetryCount: telemetry.length,
      batchCount: batches.length,
      metricCount,
      modalities: sampleId === 'normal' ? ['传感器', '车载总线'] : sampleId === 'bearing' ? ['传感器', '车载总线', '人工记录'] : ['传感器', '人工记录'],
    },
    contributions: contributionFor(sample.scenarioId, batch.qualityScore),
  }
}

function csvCell(value: string | number) {
  const text = String(value)
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function buildSampleCsv(dataset: DemoDataset, sampleId: SampleDatasetId) {
  const experiment = buildAlgorithmExperiment(dataset, sampleId)
  const label = sampleId === 'bearing' ? 1 : 0
  const batchById = new Map(dataset.dataBatches.map((item) => [item.id, item]))
  const rows = dataset.telemetry.filter((item) => item.vehicleId === experiment.vehicleId).slice(0, 500)
  return [
    'timestamp,vehicle_id,metric,value,operating_mode,label',
    ...rows.map((item) => [
      new Date(item.timestamp).toISOString(), item.vehicleId, item.metric, item.value, batchById.get(item.dataBatchId)?.operatingMode ?? '未记录', label,
    ].map(csvCell).join(',')),
  ].join('\n')
}

export function appendHealthSubmission(dataset: DemoDataset, input: {
  vehicleId: string
  symptom: string
  reporter: string
  modalities: DataModality[]
}): DemoDataset {
  if (!dataset.vehicles.some((item) => item.id === input.vehicleId)) throw new Error('上报装备不存在')
  if (input.symptom.trim().length < 4) throw new Error('请填写至少 4 个字的现象描述')
  const index = dataset.ingestionRecords.length + 1
  const recordId = `ING-USER-${String(index).padStart(4, '0')}`
  return {
    ...dataset,
    ingestionRecords: [...dataset.ingestionRecords, {
      id: recordId,
      vehicleId: input.vehicleId,
      sourceType: '人工多模态',
      modalities: input.modalities.length ? input.modalities : ['人工记录'],
      collectedAt: new Date(Date.UTC(2026, 11, 2, 8, index % 60)).toISOString(),
      operatorOpinion: `${input.reporter}：${input.symptom.trim()}`,
      status: '待复核',
    }],
    trainingSamples: [...dataset.trainingSamples, {
      id: `SMP-USER-${String(index).padStart(4, '0')}`,
      vehicleId: input.vehicleId,
      sourceRecordId: recordId,
      modality: input.modalities.includes('声音') ? '声音' : '人工记录',
      label: input.symptom.trim(),
      reviewStatus: '待审核',
    }],
  }
}
