import type { HealthLevel, ScenarioId } from './demo.ts'

export const BEARING_VEHICLE_ID = 'VEH-001'
export const SENSOR_VEHICLE_ID = 'VEH-002'
export const BEARING_COMPONENT_ID = 'CMP-RW-BEARING'
export const SENSOR_COMPONENT_ID = 'CMP-VIB-SENSOR'
export const BEARING_COMPONENT_NAME = '负重轮轴承'
export const SENSOR_COMPONENT_NAME = '振动传感器'

const operatingModes = ['起动', '怠速', '行进', '负荷', '停机'] as const
const normalComponents = [
  ['CMP-ENG', '发动机'],
  ['CMP-GBX', '变速箱'],
  ['CMP-BAT', '蓄电池'],
  ['CMP-HYD', '液压泵'],
  [BEARING_COMPONENT_ID, BEARING_COMPONENT_NAME],
] as const

export function healthLevel(score: number): HealthLevel {
  if (score >= 90) return 'A'
  if (score >= 75) return 'B'
  if (score >= 60) return 'C'
  return 'D'
}

export function scenarioForVehicleIndex(index: number): ScenarioId {
  if (index === 0) return '负重轮轴承渐变退化'
  if (index === 1) return '振动传感器异常'
  return '正常训练'
}

export function componentFor(scenarioId: ScenarioId, index: number) {
  if (scenarioId === '负重轮轴承渐变退化') return { id: BEARING_COMPONENT_ID, name: BEARING_COMPONENT_NAME }
  if (scenarioId === '振动传感器异常') return { id: SENSOR_COMPONENT_ID, name: SENSOR_COMPONENT_NAME }
  const [id, name] = normalComponents[index % normalComponents.length]
  return { id, name }
}

export function normalHealthScore(vehicleIndex: number) {
  const ladder = [96, 91, 86, 81, 77, 73, 68, 64, 58, 94]
  return ladder[(vehicleIndex - 2 + ladder.length) % ladder.length]
}

export function operatingModeFor(scenarioId: ScenarioId, vehicleIndex: number, cycle: number) {
  if (scenarioId === '负重轮轴承渐变退化') return ['行进', '负荷', '行进', '负荷', '怠速'][cycle] ?? '怠速'
  if (scenarioId === '振动传感器异常') return ['行进', '负荷', '行进', '怠速', '行进'][cycle] ?? '行进'
  return operatingModes[(vehicleIndex + cycle) % operatingModes.length]
}

export function batchQuality(scenarioId: ScenarioId, random: number) {
  const scale = 10
  if (scenarioId === '振动传感器异常') return Math.round((50 + random * 10) * scale) / scale
  if (scenarioId === '负重轮轴承渐变退化') return Math.round((90 + random * 6) * scale) / scale
  return Math.round((86 + random * 12) * scale) / scale
}

export function deriveHealth(input: {
  scenarioId: ScenarioId
  cycle: number
  cycleCount: number
  qualityScore: number
  normalScore: number
}) {
  if (input.scenarioId === '负重轮轴承渐变退化') {
    const progress = input.cycle / Math.max(1, input.cycleCount - 1)
    return {
      score: Math.round((92 - progress * 30) * 10) / 10,
      confidence: Math.round((0.9 - progress * 0.12) * 100) / 100,
    }
  }
  if (input.scenarioId === '振动传感器异常') {
    return {
      score: 84,
      confidence: Math.round(Math.max(0.35, input.qualityScore / 220) * 100) / 100,
    }
  }
  return {
    score: input.normalScore,
    confidence: Math.round(Math.min(0.97, 0.78 + (input.qualityScore - 85) / 150) * 100) / 100,
  }
}
