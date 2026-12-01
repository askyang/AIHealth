import type { DataBatch, DemoDataset, TelemetryPoint, Vehicle } from './demo.ts'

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

function metricStatus(metric: string, value: number): MetricSnapshot['status'] {
  if (metric === '振动烈度' && value > 55) return '异常'
  if ((metric === '振动烈度' && value > 50) || value > 58) return '关注'
  return '正常'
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
      status: metricStatus(metric, latest),
      change: Math.round((latest - previous) * 100) / 100,
    }
  })
  const trend = telemetry
    .filter((point) => point.metric === '振动烈度')
    .sort((a, b) => a.timestamp - b.timestamp)
    .filter((_, index, values) => index % Math.max(1, Math.floor(values.length / 60)) === 0)

  const quality = buildDataQualitySummary(batches)
  return {
    vehicle,
    batches,
    telemetry,
    latestMetrics,
    trend,
    currentMode: batches.at(-1)?.operatingMode ?? '未知',
    dataQuality: quality.averageScore,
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
  const voltage = metricValue('母线电压', 27.4)
  const rpm = Math.max(650, Math.round(metricValue('转速', 1450)))
  const definitions = [
    ['power', '动力系统', 'SYS-PWR', 3, '发动机与进排气', [['发动机转速', `${rpm} r/min`], ['机油温度', `${temperature.toFixed(1)} ℃`], ['润滑压力', `${(0.28 + pressure / 240).toFixed(2)} MPa`]]],
    ['drive', '传动系统', 'SYS-DRV', -7, '变速箱与侧减速器', [['输入轴振动', `${(vibration * .72).toFixed(1)} mm/s`], ['油液温度', `${(temperature + 7).toFixed(1)} ℃`], ['换挡压力', `${(1.1 + pressure / 80).toFixed(2)} MPa`]]],
    ['running', '行走系统', 'SYS-RUN', -13, '履带、负重轮与悬挂', [['轴承振动', `${vibration.toFixed(1)} mm/s`], ['履带张力', `${(82 + pressure / 6).toFixed(1)} kN`], ['轮毂温度', `${(temperature - 5).toFixed(1)} ℃`]]],
    ['electrical', '电气系统', 'SYS-ELE', 7, '供配电与蓄电池', [['母线电压', `${Math.min(29.4, Math.max(24, voltage / 2)).toFixed(1)} V`], ['蓄电池容量', `${Math.round(72 + base / 5)} %`], ['绝缘电阻', `${(18 + base / 8).toFixed(1)} MΩ`]]],
    ['hydraulic', '液压系统', 'SYS-HYD', 0, '液压泵、阀组与管路', [['系统压力', `${(12 + pressure / 5).toFixed(1)} MPa`], ['回油温度', `${(temperature - 3).toFixed(1)} ℃`], ['滤芯压差', `${(0.08 + vibration / 500).toFixed(2)} MPa`]]],
    ['fire', '火控系统', 'SYS-FCS', 5, '观瞄、稳定与控制', [['稳定精度', `${(0.22 + (100 - base) / 220).toFixed(2)} mil`], ['跟踪误差', `${(0.16 + vibration / 400).toFixed(2)} mil`], ['供电电压', `${Math.min(29.2, Math.max(24, voltage / 2)).toFixed(1)} V`]]],
  ] as const

  return definitions.map(([id, name, code, offset, summary, sensors]) => {
    const score = Math.max(45, Math.min(98, Math.round((base + offset - Math.max(0, vibration - 48) * .35) * 10) / 10))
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
