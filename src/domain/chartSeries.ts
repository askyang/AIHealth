export interface RemainingLifeInput {
  remainingHours: number
  lowerBound: number
  upperBound: number
  vehicleId?: string
  componentName?: string
  operatingMode?: string
}

export interface ChartPoint {
  progress: number
  value: number
  lower: number
  upper: number
}

export interface SvgGeometry {
  points: Array<ChartPoint & { x: number; y: number; lowerY: number; upperY: number }>
  linePath: string
  bandPath: string
}

const round = (value: number) => Math.round(value * 100) / 100

export function buildRemainingLifeSeries(input: RemainingLifeInput): ChartPoint[] {
  const steps = 24
  const identity = `${input.vehicleId ?? 'vehicle'}|${input.componentName ?? 'component'}|${input.operatingMode ?? 'mode'}`
  const hash = [...identity].reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 2166136261)
  const start = 86 + hash % 11
  const end = 14 + (hash >>> 5) % 13
  const curve = 0.65 + ((hash >>> 9) % 235) / 100
  const lowerSpread = Math.max(4, (input.remainingHours - input.lowerBound) / Math.max(1, input.remainingHours) * 20)
  const upperSpread = Math.max(4, (input.upperBound - input.remainingHours) / Math.max(1, input.remainingHours) * 20)

  return Array.from({ length: steps }, (_, index) => {
    const progress = index / (steps - 1)
    const value = start - (start - end) * Math.pow(progress, curve)
    const uncertainty = 0.35 + progress * 0.65
    return {
      progress: round(progress),
      value: round(value),
      lower: round(Math.max(0, value - lowerSpread * uncertainty)),
      upper: round(Math.min(100, value + upperSpread * uncertainty)),
    }
  })
}

export function toSvgGeometry(series: ChartPoint[]): SvgGeometry {
  const points = series.map((point, index) => ({
    ...point,
    x: round(index / Math.max(1, series.length - 1) * 100),
    y: round(38 - point.value * 0.34),
    lowerY: round(38 - point.lower * 0.34),
    upperY: round(38 - point.upper * 0.34),
  }))
  const path = (items: Array<{ x: number; y: number }>) => items.map((point, index) => `${index ? 'L' : 'M'}${point.x} ${point.y}`).join(' ')
  const upper = points.map((point) => ({ x: point.x, y: point.upperY }))
  const lower = [...points].reverse().map((point) => ({ x: point.x, y: point.lowerY }))
  return {
    points,
    linePath: path(points),
    bandPath: `${path(upper)} ${path(lower).replace(/^M/, 'L')} Z`,
  }
}
