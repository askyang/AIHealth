import type { HealthLevel, ScenarioId } from './demo.ts'
import { BEARING_COMPONENT_ID, healthLevel } from './scenarios.ts'

export interface HealthComponentInput {
  id: string
  name: string
  subsystemId: string
  subsystemName: string
  weight: number
  critical: boolean
  score: number
}

export interface SubsystemHealth {
  id: string
  name: string
  score: number
  contribution: number
}

export interface HealthFactor {
  name: string
  contribution: number
}

export interface HealthAggregate {
  score: number
  level: HealthLevel
  confidence: number
  subsystemScores: SubsystemHealth[]
  factors: HealthFactor[]
  cappedByCriticalComponent: boolean
}

const subsystemWeights: Record<string, number> = {
  动力系统: 0.22,
  传动系统: 0.18,
  行动系统: 0.2,
  火控系统: 0.12,
  电气系统: 0.14,
  液压系统: 0.14,
}

function round(value: number, digits = 1) {
  const scale = 10 ** digits
  return Math.round(value * scale) / scale
}

function weightedAverage(items: Array<{ score: number; weight: number }>) {
  const active = items.filter((item) => item.weight > 0)
  const total = active.reduce((sum, item) => sum + item.weight, 0)
  if (!total) return 0
  return active.reduce((sum, item) => sum + item.score * item.weight, 0) / total
}

export const healthComponentCatalog: Array<Omit<HealthComponentInput, 'score'>> = [
  { id: 'CMP-ENG', name: '发动机', subsystemId: 'power', subsystemName: '动力系统', weight: 1, critical: true },
  { id: 'CMP-GBX', name: '变速箱', subsystemId: 'drive', subsystemName: '传动系统', weight: 1, critical: true },
  { id: BEARING_COMPONENT_ID, name: '负重轮轴承', subsystemId: 'running', subsystemName: '行动系统', weight: 0.7, critical: true },
  { id: 'CMP-TRACK', name: '履带', subsystemId: 'running', subsystemName: '行动系统', weight: 0.3, critical: false },
  { id: 'CMP-FCS', name: '观瞄稳定', subsystemId: 'fire', subsystemName: '火控系统', weight: 1, critical: false },
  { id: 'CMP-BAT', name: '蓄电池', subsystemId: 'electrical', subsystemName: '电气系统', weight: 1, critical: true },
  { id: 'CMP-HYD', name: '液压泵', subsystemId: 'hydraulic', subsystemName: '液压系统', weight: 1, critical: true },
  { id: 'CMP-VIB-SENSOR', name: '振动传感器', subsystemId: 'running', subsystemName: '行动系统', weight: 0, critical: false },
]

export function componentScoresFor(input: { scenarioId: ScenarioId; cycle: number; cycleCount: number; normalScore: number }): HealthComponentInput[] {
  const progress = input.cycle / Math.max(1, input.cycleCount - 1)
  return healthComponentCatalog.map((component) => {
    if (input.scenarioId === '负重轮轴承渐变退化' && component.id === BEARING_COMPONENT_ID) {
      return { ...component, score: round(92 - progress * 34) }
    }
    if (input.scenarioId === '振动传感器异常') return { ...component, score: 84 }
    if (input.scenarioId === '负重轮轴承渐变退化') return { ...component, score: 90 }
    return { ...component, score: input.normalScore }
  })
}

export function aggregateHealth(components: HealthComponentInput[], qualityScore: number): HealthAggregate {
  const grouped = new Map<string, HealthComponentInput[]>()
  for (const component of components) {
    const bucket = grouped.get(component.subsystemName) ?? []
    bucket.push(component)
    grouped.set(component.subsystemName, bucket)
  }

  const subsystemScores = Object.entries(subsystemWeights).map(([name, weight]) => {
    const members = grouped.get(name) ?? []
    const score = round(weightedAverage(members.map((item) => ({ score: item.score, weight: item.weight }))))
    return { id: name, name, score, weight, risk: weight * Math.max(0, 100 - score) }
  })
  const riskTotal = subsystemScores.reduce((sum, item) => sum + item.risk, 0)
  const normalized = subsystemScores.map((item) => ({
    id: item.id,
    name: item.name,
    score: item.score,
    contribution: riskTotal ? round(item.risk / riskTotal * 100) : 0,
  }))
  const rawScore = weightedAverage(subsystemScores.map((item) => ({ score: item.score, weight: item.weight })))
  const cappedByCriticalComponent = components.some((item) => item.critical && item.weight > 0 && item.score < 60)
  const score = round(cappedByCriticalComponent ? Math.min(rawScore, 74) : rawScore)
  const factors = [...components]
    .filter((item) => item.weight > 0)
    .map((item) => ({ name: item.name, contribution: round((100 - item.score) * item.weight) }))
    .sort((a, b) => b.contribution - a.contribution)
    .slice(0, 3)

  return {
    score,
    level: healthLevel(score),
    confidence: round(Math.min(0.97, Math.max(0, qualityScore) / 100), 2),
    subsystemScores: normalized,
    factors,
    cappedByCriticalComponent,
  }
}
