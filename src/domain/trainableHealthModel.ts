import type { DemoDataset, TelemetryPoint } from './demo.ts'

const FEATURE_METRICS = ['振动烈度', '机油温度', '系统压力', '母线电压', '转速'] as const
const ANOMALY_THRESHOLD = 0.65

export interface HealthTrainingSample {
  id: string
  features: number[]
  label: 0 | 1
  source: '内置遥测' | '用户CSV'
}

export interface TrainableHealthModel {
  name: '健康异常逻辑回归'
  version: string
  epoch: number
  weights: number[]
  bias: number
  featureMeans: number[]
  featureScales: number[]
  trainedSampleCount: number
}

export interface HealthModelMetrics {
  loss: number
  accuracy: number
  recall: number
  falseAlarmRate: number
}

export interface HealthModelPrediction {
  modelVersion: string
  anomalyProbability: number
  classification: '正常' | '异常'
  featureValues: number[]
}

function round(value: number, digits = 4) {
  const scale = 10 ** digits
  return Math.round(value * scale) / scale
}

function sigmoid(value: number) {
  if (value >= 0) return 1 / (1 + Math.exp(-value))
  const exp = Math.exp(value)
  return exp / (1 + exp)
}

function mean(values: number[]) {
  return values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length)
}

function featuresFor(points: TelemetryPoint[]) {
  return FEATURE_METRICS.map((metric) => {
    const values = points.filter((point) => point.metric === metric).map((point) => point.value)
    return values.length ? mean(values) : 0
  })
}

function normalize(model: TrainableHealthModel, features: number[]) {
  return features.map((value, index) => (value - model.featureMeans[index]) / model.featureScales[index])
}

function probability(model: TrainableHealthModel, features: number[]) {
  const normalized = normalize(model, features)
  return sigmoid(normalized.reduce((sum, value, index) => sum + value * model.weights[index], model.bias))
}

export function createHealthTrainingSet(dataset: DemoDataset): HealthTrainingSample[] {
  const scenarioByVehicle = new Map(dataset.vehicles.map((vehicle) => [vehicle.id, vehicle.scenarioId]))
  const pointsByBatch = new Map<string, TelemetryPoint[]>()
  for (const point of dataset.telemetry) {
    const points = pointsByBatch.get(point.dataBatchId) ?? []
    points.push(point)
    pointsByBatch.set(point.dataBatchId, points)
  }
  return dataset.dataBatches.flatMap((batch) => {
    const scenario = scenarioByVehicle.get(batch.vehicleId)
    if (scenario === '振动传感器异常') return []
    return [{
      id: batch.id,
      features: featuresFor(pointsByBatch.get(batch.id) ?? []),
      label: scenario === '负重轮轴承渐变退化' ? 1 as const : 0 as const,
      source: '内置遥测' as const,
    }]
  })
}

export function splitHealthTrainingSamples(samples: HealthTrainingSample[]) {
  const training: HealthTrainingSample[] = []
  const validation: HealthTrainingSample[] = []
  for (const label of [0, 1] as const) {
    const group = samples.filter((sample) => sample.label === label)
    if (group.length < 2) throw new Error(`标签 ${label} 至少需要 2 个样本才能拆分训练集和验证集`)
    const validationCount = Math.max(1, Math.floor(group.length * 0.2))
    training.push(...group.slice(0, -validationCount))
    validation.push(...group.slice(-validationCount))
  }
  return { training, validation }
}

export function createInitialHealthModel(samples: HealthTrainingSample[], version: string): TrainableHealthModel {
  if (samples.length < 2) throw new Error('至少需要 2 个训练样本')
  if (!samples.some((sample) => sample.label === 0) || !samples.some((sample) => sample.label === 1)) {
    throw new Error('训练数据必须同时包含正常和异常标签')
  }
  const dimension = samples[0].features.length
  if (!dimension || samples.some((sample) => sample.features.length !== dimension)) throw new Error('训练特征维度不一致')
  const featureMeans = Array.from({ length: dimension }, (_, index) => mean(samples.map((sample) => sample.features[index])))
  const featureScales = featureMeans.map((featureMean, index) => {
    const variance = mean(samples.map((sample) => (sample.features[index] - featureMean) ** 2))
    return Math.max(Math.sqrt(variance), 1e-6)
  })
  return {
    name: '健康异常逻辑回归', version, epoch: 0, weights: Array(dimension).fill(0), bias: 0,
    featureMeans, featureScales, trainedSampleCount: samples.length,
  }
}

export function trainHealthModelEpoch(model: TrainableHealthModel, samples: HealthTrainingSample[], learningRate = 0.12): TrainableHealthModel {
  const weightGradients = Array(model.weights.length).fill(0)
  let biasGradient = 0
  const positiveCount = samples.filter((sample) => sample.label === 1).length
  const negativeCount = samples.length - positiveCount
  const positiveWeight = samples.length / Math.max(1, 2 * positiveCount)
  const negativeWeight = samples.length / Math.max(1, 2 * negativeCount)
  for (const sample of samples) {
    const normalized = normalize(model, sample.features)
    const classWeight = sample.label === 1 ? positiveWeight : negativeWeight
    const error = (probability(model, sample.features) - sample.label) * classWeight
    normalized.forEach((value, index) => { weightGradients[index] += error * value })
    biasGradient += error
  }
  return {
    ...model,
    epoch: model.epoch + 1,
    weights: model.weights.map((weight, index) => weight - learningRate * weightGradients[index] / samples.length),
    bias: model.bias - learningRate * biasGradient / samples.length,
    trainedSampleCount: samples.length,
  }
}

export function evaluateHealthModel(model: TrainableHealthModel, samples: HealthTrainingSample[]): HealthModelMetrics {
  let loss = 0
  let correct = 0
  let positives = 0
  let truePositives = 0
  let negatives = 0
  let falsePositives = 0
  for (const sample of samples) {
    const score = Math.min(1 - 1e-9, Math.max(1e-9, probability(model, sample.features)))
    const predicted = score >= ANOMALY_THRESHOLD ? 1 : 0
    loss += -(sample.label * Math.log(score) + (1 - sample.label) * Math.log(1 - score))
    if (predicted === sample.label) correct += 1
    if (sample.label === 1) {
      positives += 1
      if (predicted === 1) truePositives += 1
    } else {
      negatives += 1
      if (predicted === 1) falsePositives += 1
    }
  }
  return {
    loss: round(loss / Math.max(1, samples.length)),
    accuracy: round(correct / Math.max(1, samples.length)),
    recall: round(truePositives / Math.max(1, positives)),
    falseAlarmRate: round(falsePositives / Math.max(1, negatives)),
  }
}

export function predictVehicleHealth(model: TrainableHealthModel, dataset: DemoDataset, vehicleId: string): HealthModelPrediction {
  const latestBatch = dataset.dataBatches.filter((batch) => batch.vehicleId === vehicleId).at(-1)
  if (!latestBatch) throw new Error('该装备没有可推理的数据批次')
  const featureValues = featuresFor(dataset.telemetry.filter((point) => point.dataBatchId === latestBatch.id))
  const anomalyProbability = round(probability(model, featureValues))
  return {
    modelVersion: model.version,
    anomalyProbability,
    classification: anomalyProbability >= ANOMALY_THRESHOLD ? '异常' : '正常',
    featureValues,
  }
}

export function parseLabeledTelemetryCsv(csv: string): HealthTrainingSample[] {
  const lines = csv.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  if (lines.length < 2) throw new Error('CSV 没有可训练记录')
  const headers = lines[0].split(',').map((item) => item.trim().toLowerCase())
  const required = ['vehicle_id', 'metric', 'value', 'label']
  const missing = required.filter((field) => !headers.includes(field))
  if (missing.length) throw new Error(`训练 CSV 缺少字段：${missing.join('、')}`)
  const index = Object.fromEntries(headers.map((header, position) => [header, position]))
  const grouped = new Map<string, Array<{ metric: string; value: number; label: 0 | 1 }>>()
  for (const [rowIndex, line] of lines.slice(1).entries()) {
    const cells = line.split(',').map((item) => item.trim())
    const value = Number(cells[index.value])
    const labelValue = Number(cells[index.label])
    if (!Number.isFinite(value) || (labelValue !== 0 && labelValue !== 1)) throw new Error(`第 ${rowIndex + 2} 行 value 或 label 无效`)
    const key = `${cells[index.vehicle_id]}:${Math.floor(rowIndex / FEATURE_METRICS.length)}`
    const rows = grouped.get(key) ?? []
    rows.push({ metric: cells[index.metric], value, label: labelValue as 0 | 1 })
    grouped.set(key, rows)
  }
  const samples = [...grouped.entries()].flatMap(([id, rows]) => {
    if (!FEATURE_METRICS.every((metric) => rows.some((row) => row.metric === metric))) return []
    const label = rows[0].label
    if (rows.some((row) => row.label !== label)) throw new Error(`样本 ${id} 的标签不一致`)
    return [{
      id: `CSV-${id}`,
      features: FEATURE_METRICS.map((metric) => mean(rows.filter((row) => row.metric === metric).map((row) => row.value))),
      label,
      source: '用户CSV' as const,
    }]
  })
  if (!samples.length) throw new Error(`每个训练窗口都需要包含：${FEATURE_METRICS.join('、')}`)
  return samples
}
