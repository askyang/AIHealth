import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { buildRemainingLifeSeries, toSvgGeometry } from '../src/domain/chartSeries.ts'

describe('动态图表序列', () => {
  it('根据剩余寿命生成单调退化且带可信区间的序列', () => {
    const series = buildRemainingLifeSeries({ remainingHours: 120, lowerBound: 90, upperBound: 155, vehicleId: 'VEH-001', componentName: '发动机', operatingMode: '负荷' })

    assert.equal(series.length, 24)
    assert.ok(series.every((point, index) => index === 0 || point.value <= series[index - 1].value))
    assert.ok(series.every((point) => point.lower <= point.value && point.upper >= point.value))
    assert.ok((series.at(-1)?.value ?? 0) >= 14 && (series.at(-1)?.value ?? 0) <= 26)
  })

  it('把数据序列转换为可直接绘制的动态 SVG 几何', () => {
    const geometry = toSvgGeometry(buildRemainingLifeSeries({ remainingHours: 80, lowerBound: 60, upperBound: 110, vehicleId: 'VEH-001', componentName: '液压泵', operatingMode: '怠速' }))

    assert.match(geometry.linePath, /^M/)
    assert.match(geometry.bandPath, /Z$/)
    assert.ok(!geometry.linePath.includes('NaN'))
    assert.equal(geometry.points.length, 24)
  })

  it('不同装备和工况生成显著不同但可重复的退化轨迹', () => {
    const first = buildRemainingLifeSeries({ remainingHours: 120, lowerBound: 90, upperBound: 155, vehicleId: 'VEH-001', componentName: '发动机', operatingMode: '负荷' })
    const second = buildRemainingLifeSeries({ remainingHours: 120, lowerBound: 90, upperBound: 155, vehicleId: 'VEH-019', componentName: '负重轮轴承', operatingMode: '复杂地形' })

    assert.deepEqual(first, buildRemainingLifeSeries({ remainingHours: 120, lowerBound: 90, upperBound: 155, vehicleId: 'VEH-001', componentName: '发动机', operatingMode: '负荷' }))
    assert.notDeepEqual(first.map((point) => point.value), second.map((point) => point.value))
    assert.ok(first.some((point, index) => Math.abs(point.value - second[index].value) > 4))
  })
})
