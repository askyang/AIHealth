export interface LifeEstimate {
  applicable: boolean
  pauseReason: string
  remainingHours: number
  lowerBound: number
  upperBound: number
  confidence: number
}

function round(value: number, digits = 2) {
  const scale = 10 ** digits
  return Math.round(value * scale) / scale
}

export function predictRemainingLife(scores: number[], hoursPerCycle = 10): LifeEstimate {
  if (scores.length < 2 || scores.some((score) => !Number.isFinite(score))) {
    return { applicable: false, pauseReason: '测点缺失，暂停输出剩余寿命', remainingHours: 0, lowerBound: 0, upperBound: 0, confidence: 0 }
  }

  const count = scores.length
  const xMean = (count - 1) / 2
  const yMean = scores.reduce((sum, score) => sum + score, 0) / count
  let numerator = 0
  let denominator = 0
  for (let index = 0; index < count; index += 1) {
    const x = index - xMean
    numerator += x * (scores[index] - yMean)
    denominator += x * x
  }
  const slope = denominator === 0 ? 0 : numerator / denominator
  const residuals = scores.map((score, index) => score - (yMean + slope * (index - xMean)))
  const spread = Math.sqrt(residuals.reduce((sum, item) => sum + item * item, 0) / count)
  const last = scores[count - 1]
  const remainingCycles = slope >= -0.05 ? 200 : Math.max(0, (last - 40) / -slope)
  const remainingHours = Math.round(remainingCycles * hoursPerCycle)
  const ratio = Math.min(0.45, Math.max(0.08, spread / Math.max(1, last)))
  return {
    applicable: true,
    pauseReason: '',
    remainingHours,
    lowerBound: Math.max(0, Math.round(remainingHours * (1 - ratio))),
    upperBound: Math.round(remainingHours * (1 + ratio)),
    confidence: round(Math.max(0.35, 0.9 - spread / 30)),
  }
}
