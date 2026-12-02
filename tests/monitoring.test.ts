import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { generateDemoDataset } from '../src/data/generateDemoDataset.ts'
import { buildDataQualitySummary, buildMonitoringBrief, buildSystemTopology, buildVehicleMonitoringSnapshot } from '../src/domain/monitoring.ts'

describe('数据治理与状态监测', () => {
  const dataset = generateDemoDataset()

  it('数据质量汇总覆盖全部批次且分类数量守恒', () => {
    const summary = buildDataQualitySummary(dataset.dataBatches)

    assert.equal(summary.total, dataset.dataBatches.length)
    assert.equal(summary.excellent + summary.good + summary.attention, summary.total)
    assert.ok(summary.averageScore >= 0 && summary.averageScore <= 100)
  })

  it('单车监测快照只消费该车辆的批次和遥测数据', () => {
    const vehicle = dataset.vehicles[0]
    const snapshot = buildVehicleMonitoringSnapshot(dataset, vehicle.id)

    assert.equal(snapshot.vehicle.id, vehicle.id)
    assert.ok(snapshot.batches.every((item) => item.vehicleId === vehicle.id))
    assert.ok(snapshot.telemetry.every((item) => item.vehicleId === vehicle.id))
    assert.ok(snapshot.latestMetrics.length >= 5)
  })

  it('监测快照输出按时间排序的确定性趋势', () => {
    const snapshot = buildVehicleMonitoringSnapshot(dataset, dataset.vehicles[0].id)
    const timestamps = snapshot.trend.map((point) => point.timestamp)

    assert.deepEqual(timestamps, [...timestamps].sort((a, b) => a - b))
    assert.ok(snapshot.trend.length > 20)
    assert.ok(snapshot.trend.every((point) => Number.isFinite(point.value)))
  })

  it('整车拓扑包含可追溯监测点、状态和关键参数', () => {
    const snapshot = buildVehicleMonitoringSnapshot(dataset, dataset.vehicles[0].id)
    const topology = buildSystemTopology(snapshot)

    assert.equal(topology.length, 6)
    assert.ok(topology.every((system) => system.sensors.length >= 2))
    assert.ok(topology.every((system) => system.score >= 0 && system.score <= 100))
    assert.ok(topology.some((system) => system.status !== '正常'))
    assert.ok(topology.flatMap((system) => system.sensors).every((sensor) => sensor.value.length > 0))
  })

  it('监测预分析跟随最低分系统，正常时不提示固定风险', () => {
    const stable = buildMonitoringBrief([
      { id: 'power', name: '动力系统', code: 'SYS-PWR', score: 92, status: '正常', summary: '', sensors: [] },
      { id: 'running', name: '行走系统', code: 'SYS-RUN', score: 88, status: '正常', summary: '', sensors: [] },
    ])
    const risk = buildMonitoringBrief([
      { id: 'power', name: '动力系统', code: 'SYS-PWR', score: 92, status: '正常', summary: '', sensors: [] },
      { id: 'running', name: '行走系统', code: 'SYS-RUN', score: 58, status: '异常', summary: '', sensors: [] },
    ])

    assert.match(stable.title, /稳定/)
    assert.match(risk.title, /行走系统/)
    assert.equal(risk.detail.includes('58'), true)
    assert.notEqual(stable.title, risk.title)
  })
})
