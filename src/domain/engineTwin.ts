import type { MetricSnapshot, MonitoringSnapshot } from './monitoring.ts'

export interface EngineTwinState {
  vehicleId: string
  rpm: number
  oilTemperature: number
  oilPressure: number
  vibration: number
  torqueNm: number
  powerKw: number
  loadPercent: number
  status: MetricSnapshot['status']
  statusText: string
}

function metric(snapshot: MonitoringSnapshot, name: string, fallback: number) {
  return snapshot.latestMetrics.find((item) => item.metric === name)?.value ?? fallback
}

export function buildEngineTwinState(snapshot: MonitoringSnapshot): EngineTwinState {
  const rpm = Math.max(650, Math.round(metric(snapshot, '转速', 1650)))
  const oilTemperature = Math.round(metric(snapshot, '机油温度', 86) * 10) / 10
  const systemPressure = metric(snapshot, '系统压力', 52)
  const oilPressure = Math.round((0.28 + Math.min(100, Math.max(0, systemPressure)) / 100 * 0.42) * 100) / 100
  const vibration = Math.round(metric(snapshot, '振动烈度', 38) * 10) / 10
  const loadPercent = Math.min(100, Math.max(20, Math.round(rpm / 24)))
  const healthFactor = snapshot.vehicle.healthScore / 100
  const torqueNm = Math.round((620 + loadPercent * 8.4) * healthFactor)
  const powerKw = Math.round(torqueNm * rpm / 9550)
  const status: EngineTwinState['status'] = vibration > 55 || oilTemperature > 112
    ? '异常'
    : vibration > 50 || oilTemperature > 102 || oilPressure < 0.3
      ? '关注'
      : '正常'

  return {
    vehicleId: snapshot.vehicle.id,
    rpm,
    oilTemperature,
    oilPressure,
    vibration,
    torqueNm,
    powerKw,
    loadPercent,
    status,
    statusText: status === '正常' ? '运行参数稳定' : status === '关注' ? '建议检查润滑与支承状态' : '需尽快停机检查',
  }
}
