import type { DataBatch, DemoDataset, ScenarioId, TelemetryPoint, Vehicle } from './demo.ts'

export interface DataQualitySummary {
  total: number
  averageScore: number
  excellent: number
  good: number
  attention: number
}

export interface MetricSnapshot {
  metric: string
  value: number
  unit: string
  status: '正常' | '关注' | '异常'
  change: number
}

export interface MonitoringSnapshot {
  vehicle: Vehicle
  batches: DataBatch[]
  telemetry: TelemetryPoint[]
  latestMetrics: MetricSnapshot[]
  trend: TelemetryPoint[]
  currentMode: string
  dataQuality: number
  subsystemScores: Array<{ name: string; score: number }>
}

export interface TopologySensor {
  name: string
  value: string
  status: MetricSnapshot['status']
}

export interface SystemTopologyNode {
  id: string
  name: string
  code: string
  score: number
  status: MetricSnapshot['status']
  summary: string
  sensors: TopologySensor[]
}

const metricUnits: Record<string, string> = {
  振动烈度: 'mm/s',
  机油温度: '℃',
  系统压力: 'MPa',
  母线电压: 'V',
  转速: 'r/min',
}

export function buildDataQualitySummary(batches: DataBatch[]): DataQualitySummary {
  const totalScore = batches.reduce((sum, batch) => sum + batch.qualityScore, 0)
  return {
    total: batches.length,
    averageScore: batches.length ? Math.round((totalScore / batches.length) * 10) / 10 : 0,
    excellent: batches.filter((batch) => batch.qualityScore >= 95).length,
    good: batches.filter((batch) => batch.qualityScore >= 85 && batch.qualityScore < 95).length,
    attention: batches.filter((batch) => batch.qualityScore < 85).length,
  }
}

interface MetricLimit {
  highWatch?: number
  highAbnormal?: number
  lowWatch?: number
  lowAbnormal?: number
}

export const metricBaselines: Record<string, Record<string, number>> = {
  振动烈度: { 起动: 8, 怠速: 5, 行进: 18, 负荷: 26, 停机: 1.5 },
  机油温度: { 起动: 48, 怠速: 72, 行进: 92, 负荷: 104, 停机: 34 },
  系统压力: { 起动: 10, 怠速: 14, 行进: 18, 负荷: 22, 停机: 1.2 },
  母线电压: { 起动: 25.4, 怠速: 27.2, 行进: 27.6, 负荷: 26.8, 停机: 25.1 },
  转速: { 起动: 900, 怠速: 780, 行进: 1650, 负荷: 2100, 停机: 0 },
}

const metricLimits: Record<string, Record<string, MetricLimit>> = {
  振动烈度: {
    起动: { lowAbnormal: 1, highWatch: 14, highAbnormal: 20 },
    怠速: { lowAbnormal: 1, highWatch: 9, highAbnormal: 12 },
    行进: { lowAbnormal: 1, highWatch: 28, highAbnormal: 36 },
    负荷: { lowAbnormal: 1, highWatch: 36, highAbnormal: 45 },
    停机: { highWatch: 4, highAbnormal: 8 },
  },
  机油温度: {
    起动: { highWatch: 70, highAbnormal: 85 },
    怠速: { highWatch: 90, highAbnormal: 100 },
    行进: { highWatch: 105, highAbnormal: 112 },
    负荷: { highWatch: 110, highAbnormal: 118 },
    停机: { highWatch: 60, highAbnormal: 80 },
  },
  系统压力: {
    起动: { lowAbnormal: 4, highAbnormal: 20 },
    怠速: { lowAbnormal: 8, highAbnormal: 24 },
    行进: { lowAbnormal: 10, highAbnormal: 28 },
    负荷: { lowAbnormal: 12, highAbnormal: 32 },
    停机: { highWatch: 6, highAbnormal: 10 },
  },
  母线电压: {
    起动: { lowAbnormal: 22, highAbnormal: 30 },
    怠速: { lowAbnormal: 22, highAbnormal: 30 },
    行进: { lowAbnormal: 22, highAbnormal: 30 },
    负荷: { lowAbnormal: 22, highAbnormal: 30 },
    停机: { lowAbnormal: 22, highAbnormal: 30 },
  },
  转速: {
    起动: { lowAbnormal: 400, highAbnormal: 1800 },
    怠速: { lowAbnormal: 500, highAbnormal: 1400 },
    行进: { lowAbnormal: 900, highAbnormal: 2600 },
    负荷: { lowAbnormal: 1200, highAbnormal: 2800 },
    停机: { highWatch: 80, highAbnormal: 300 },
  },
}

const metricNoise: Record<string, number> = {
  振动烈度: 1.2,
  机油温度: 1.5,
  系统压力: 0.4,
  母线电压: 0.25,
  转速: 30,
}

function roundMetric(value: number, digits = 2) {
  const scale = 10 ** digits
  return Math.round(value * scale) / scale
}

export function metricStatus(metric: string, value: number, mode = '行进'): MetricSnapshot['status'] {
  const limit = metricLimits[metric]?.[mode]
  if (!limit) return '正常'
  if (limit.highAbnormal != null && value >= limit.highAbnormal) return '异常'
  if (limit.lowAbnormal != null && value <= limit.lowAbnormal) return '异常'
  if (limit.highWatch != null && value >= limit.highWatch) return '关注'
  if (limit.lowWatch != null && value <= limit.lowWatch) return '关注'
  return '正常'
}

export function metricWatchLine(metric: string, mode: string) {
  return metricLimits[metric]?.[mode]?.highWatch
}

export function sampleMetricValue(input: {
  metric: string
  mode: string
  scenarioId: ScenarioId
  cycle: number
  cycleCount: number
  noise: number
}) {
  const base = metricBaselines[input.metric]?.[input.mode] ?? metricBaselines[input.metric]?.['行进'] ?? 0
  if (input.scenarioId === '负重轮轴承渐变退化' && input.metric === '振动烈度') {
    const progress = input.cycle / Math.max(1, input.cycleCount - 1)
    return roundMetric(base + progress * 20 + input.noise * metricNoise[input.metric])
  }
  if (input.scenarioId === '振动传感器异常' && input.metric === '振动烈度') {
    return input.cycle % 2 === 0 ? 0 : roundMetric(base + 55)
  }
  if (input.metric === '转速' && input.mode === '停机') return 0
  const value = base + input.noise * (metricNoise[input.metric] ?? 1)
  if (input.metric === '转速') return Math.max(0, Math.round(value))
  return roundMetric(Math.max(0, value))
}

export function buildMonitoringBrief(systems: SystemTopologyNode[]): { title: string; detail: string } {
  const weakest = [...systems].sort((a, b) => a.score - b.score)[0]
  if (!weakest || weakest.status === '正常') {
    return { title: '各分系统状态稳定', detail: '当前关键参数处于对应工况的基准区间内。' }
  }
  return {
    title: `${weakest.name}需要关注`,
    detail: `${weakest.name}健康度 ${weakest.score} 分，建议进入健康评估查看贡献因子和置信度。`,
  }
}

export function buildVehicleMonitoringSnapshot(dataset: DemoDataset, vehicleId: string): MonitoringSnapshot {
  const vehicle = dataset.vehicles.find((item) => item.id === vehicleId)
  if (!vehicle) throw new Error(`未找到装备：${vehicleId}`)

  const batches = dataset.dataBatches.filter((item) => item.vehicleId === vehicleId)
  const telemetry = dataset.telemetry.filter((item) => item.vehicleId === vehicleId)
  const metricNames = [...new Set(telemetry.map((point) => point.metric))]
  const latestMetrics = metricNames.map((metric) => {
    const points = telemetry.filter((point) => point.metric === metric).sort((a, b) => a.timestamp - b.timestamp)
    const latest = points.at(-1)?.value ?? 0
    const previous = points.at(-2)?.value ?? latest
    return {
      metric,
      value: latest,
      unit: metricUnits[metric] ?? '',
      status: metricStatus(metric, latest, batches.at(-1)?.operatingMode ?? '行进'),
      change: Math.round((latest - previous) * 100) / 100,
    }
  })
  const trend = telemetry
    .filter((point) => point.metric === '振动烈度')
    .sort((a, b) => a.timestamp - b.timestamp)
    .filter((_, index, values) => index % Math.max(1, Math.floor(values.length / 60)) === 0)

  const quality = buildDataQualitySummary(batches)
  const assessment = dataset.assessments.filter((item) => item.vehicleId === vehicleId).at(-1)
  return {
    vehicle,
    batches,
    telemetry,
    latestMetrics,
    trend,
    currentMode: batches.at(-1)?.operatingMode ?? '未知',
    dataQuality: quality.averageScore,
    subsystemScores: assessment?.subsystemScores ?? [],
  }
}

function topologyStatus(score: number): MetricSnapshot['status'] {
  if (score < 62) return '异常'
  if (score < 76) return '关注'
  return '正常'
}

export function buildSystemTopology(snapshot: MonitoringSnapshot): SystemTopologyNode[] {
  const metricValue = (name: string, fallback: number) => snapshot.latestMetrics.find((item) => item.metric === name)?.value ?? fallback
  const base = snapshot.vehicle.healthScore
  const vibration = metricValue('振动烈度', 38)
  const temperature = metricValue('机油温度', 82)
  const pressure = metricValue('系统压力', 48)
  const voltage = metricValue('母线电压', 27.2)
  const rpm = Math.round(metricValue('转速', 0))
  const definitions = [
    ['power', '动力系统', 'SYS-PWR', 3, '发动机与进排气', [['发动机转速', `${rpm} r/min`], ['机油温度', `${temperature.toFixed(1)} ℃`], ['润滑压力', `${(0.22 + Math.min(pressure, 30) / 100).toFixed(2)} MPa`]]],
    ['drive', '传动系统', 'SYS-DRV', -7, '变速箱与侧减速器', [['输入轴振动', `${(vibration * .72).toFixed(1)} mm/s`], ['油液温度', `${(temperature + 7).toFixed(1)} ℃`], ['换挡压力', `${(1.1 + pressure / 40).toFixed(2)} MPa`]]],
    ['running', '行动系统', 'SYS-RUN', -13, '履带、负重轮与悬挂', [['轴承振动', `${vibration.toFixed(1)} mm/s`], ['履带张力', `${(82 + pressure).toFixed(1)} kN`], ['轮毂温度', `${(temperature - 5).toFixed(1)} ℃`]]],
    ['electrical', '电气系统', 'SYS-ELE', 7, '供配电与蓄电池', [['母线电压', `${voltage.toFixed(1)} V`], ['蓄电池容量', `${Math.round(72 + base / 5)} %`], ['绝缘电阻', `${(18 + base / 8).toFixed(1)} MΩ`]]],
    ['hydraulic', '液压系统', 'SYS-HYD', 0, '液压泵、阀组与管路', [['系统压力', `${pressure.toFixed(1)} MPa`], ['回油温度', `${(temperature - 3).toFixed(1)} ℃`], ['滤芯压差', `${(0.08 + vibration / 500).toFixed(2)} MPa`]]],
    ['fire', '火控系统', 'SYS-FCS', 5, '观瞄、稳定与控制', [['稳定精度', `${(0.22 + (100 - base) / 220).toFixed(2)} mil`], ['跟踪误差', `${(0.16 + vibration / 400).toFixed(2)} mil`], ['供电电压', `${voltage.toFixed(1)} V`]]],
  ] as const

  const scored = new Map(snapshot.subsystemScores.map((item) => [item.name, item.score]))
  return definitions.map(([id, name, code, offset, summary, sensors]) => {
    const score = scored.get(name) ?? Math.max(45, Math.min(98, Math.round((base + offset) * 10) / 10))
    const status = topologyStatus(score)
    return {
      id,
      name,
      code,
      score,
      status,
      summary,
      sensors: sensors.map(([sensorName, value], index) => ({ name: sensorName, value, status: index === 0 ? status : score < 68 && index === 1 ? '关注' : '正常' })),
    }
  })
}
