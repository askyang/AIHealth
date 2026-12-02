import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { aggregateHealth, componentScoresFor, type HealthComponentInput } from '../src/domain/healthScore.ts'
import { classifyDiagnosis } from '../src/domain/diagnosisRules.ts'
import { predictRemainingLife } from '../src/domain/lifePrediction.ts'
import { healthLevel } from '../src/domain/scenarios.ts'
import { generateDemoDataset } from '../src/data/generateDemoDataset.ts'

function catalog(score: number, bearing = score): HealthComponentInput[] {
  return componentScoresFor({ scenarioId: '正常训练', cycle: 0, cycleCount: 5, normalScore: score }).map((item) => (
    item.id === 'CMP-RW-BEARING' ? { ...item, score: bearing } : item
  ))
}

describe('健康评分、诊断门限和寿命', () => {
  it('只降低一个部件时，所属分系统和整车一起变化，重复计算一致', () => {
    const base = aggregateHealth(catalog(90), 95)
    const lowered = aggregateHealth(catalog(90, 70), 95)
    const running = (result: ReturnType<typeof aggregateHealth>) => result.subsystemScores.find((item) => item.name === '行动系统')?.score

    assert.ok((running(lowered) ?? 100) < (running(base) ?? 0))
    assert.ok(lowered.score < base.score)
    assert.deepEqual(lowered, aggregateHealth(catalog(90, 70), 95))
  })

  it('等级分界为 90、75、60，关键部件低于 60 时整车不能评为 A 或 B', () => {
    assert.equal(healthLevel(90), 'A')
    assert.equal(healthLevel(89.9), 'B')
    assert.equal(healthLevel(75), 'B')
    assert.equal(healthLevel(74.9), 'C')
    assert.equal(healthLevel(60), 'C')
    assert.equal(healthLevel(59.9), 'D')
    const capped = aggregateHealth(catalog(95, 55), 95)
    assert.equal(capped.cappedByCriticalComponent, true)
    assert.ok(capped.score <= 74)
    assert.ok(capped.level === 'C' || capped.level === 'D')
  })

  it('未确认门限时不输出确定故障，传感器异常也不会变成确定', () => {
    assert.equal(classifyDiagnosis('部件退化', 0.99, null), '疑似')
    assert.equal(classifyDiagnosis('部件退化', 0.7, 0.8), '疑似')
    assert.equal(classifyDiagnosis('部件退化', 0.9, 0.8), '确定')
    assert.equal(classifyDiagnosis('传感器异常', 0.99, 0.5), '传感器异常')
    const dataset = generateDemoDataset()
    assert.ok(dataset.diagnoses.every((item) => item.conclusionType !== '确定'))
    assert.ok(dataset.diagnoses.filter((item) => item.scenarioId === '振动传感器异常').every((item) => item.conclusionType === '传感器异常'))
  })

  it('缺测点时暂停寿命，退化轨迹的区间不使用固定比例', () => {
    const paused = predictRemainingLife([])
    assert.equal(paused.applicable, false)
    assert.match(paused.pauseReason, /测点缺失/)
    const declining = predictRemainingLife([92, 84, 76, 68, 58])
    assert.equal(declining.applicable, true)
    assert.notEqual(declining.lowerBound, Math.round(declining.remainingHours * 0.78))
    assert.notEqual(declining.upperBound, Math.round(declining.remainingHours * 1.24))
    const sensor = generateDemoDataset().predictions.filter((item) => item.scenarioId === '振动传感器异常')
    assert.ok(sensor.every((item) => item.applicable === false))
  })

  it('同一故障源在生成数据里只有一条未关闭预警', () => {
    const dataset = generateDemoDataset()
    const bearing = dataset.alerts.filter((item) => item.vehicleId === 'VEH-001' && item.componentId === 'CMP-RW-BEARING' && item.status !== '已关闭')
    assert.equal(bearing.length, 1)
    assert.ok(bearing[0].triggerEvidence.length > 0)
    assert.match(bearing[0].leadTimeNote, /不能作为表8验收结论/)
  })
})
