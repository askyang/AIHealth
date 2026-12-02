import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { generateDemoDataset } from '../src/data/generateDemoDataset.ts'
import { metricStatus } from '../src/domain/monitoring.ts'
import { buildOverviewStats } from '../src/domain/overview.ts'

const BEARING_VEHICLE_ID = 'VEH-001'
const SENSOR_VEHICLE_ID = 'VEH-002'
const BEARING_COMPONENT_ID = 'CMP-RW-BEARING'

describe('工况阈值与场景主线', () => {
  const dataset = generateDemoDataset()

  it('同一振动值在怠速判为异常、在负荷判为正常', () => {
    assert.equal(metricStatus('振动烈度', 12, '怠速'), '异常')
    assert.equal(metricStatus('振动烈度', 12, '负荷'), '正常')
    assert.equal(metricStatus('振动烈度', 0, '行进'), '异常')
    assert.equal(metricStatus('振动烈度', 0, '停机'), '正常')
  })

  it('转速遥测使用转速量级', () => {
    const rpm = dataset.telemetry.filter((point) => point.metric === '转速')

    assert.ok(rpm.length > 100)
    assert.ok(rpm.every((point) => point.value === 0 || point.value >= 600))
  })

  it('每台装备的健康分等于该车最新评估', () => {
    for (const vehicle of dataset.vehicles) {
      const latest = dataset.assessments.filter((item) => item.vehicleId === vehicle.id).at(-1)
      assert.ok(latest)
      assert.equal(vehicle.healthScore, latest.score)
      assert.equal(vehicle.healthLevel, latest.level)
    }
  })

  it('负重轮轴承退化场景贯穿同一部件', () => {
    const vehicle = dataset.vehicles.find((item) => item.id === BEARING_VEHICLE_ID)
    assert.equal(vehicle?.scenarioId, '负重轮轴承渐变退化')

    const diagnoses = dataset.diagnoses.filter((item) => item.vehicleId === BEARING_VEHICLE_ID)
    const predictions = dataset.predictions.filter((item) => item.vehicleId === BEARING_VEHICLE_ID)
    const alerts = dataset.alerts.filter((item) => item.vehicleId === BEARING_VEHICLE_ID)
    assert.ok(diagnoses.length > 0)
    assert.ok(predictions.length > 0)
    assert.ok(alerts.length > 0)

    for (const item of [...diagnoses, ...predictions, ...alerts]) {
      assert.equal(item.componentId, BEARING_COMPONENT_ID)
      assert.equal(item.componentName, '负重轮轴承')
    }
    assert.ok(diagnoses.every((item) => item.kind === '部件退化' && item.conclusion.includes('负重轮轴承')))
    assert.ok(alerts.every((item) => item.title.includes('负重轮轴承')))
  })

  it('振动传感器异常不判成负重轮轴承故障', () => {
    const vehicle = dataset.vehicles.find((item) => item.id === SENSOR_VEHICLE_ID)
    assert.equal(vehicle?.scenarioId, '振动传感器异常')

    const diagnoses = dataset.diagnoses.filter((item) => item.vehicleId === SENSOR_VEHICLE_ID)
    const alerts = dataset.alerts.filter((item) => item.vehicleId === SENSOR_VEHICLE_ID)
    const batches = dataset.dataBatches.filter((item) => item.vehicleId === SENSOR_VEHICLE_ID)

    assert.ok(diagnoses.length > 0)
    assert.ok(diagnoses.every((item) => item.kind === '传感器异常'))
    assert.ok(diagnoses.every((item) => !item.conclusion.includes('负重轮轴承')))
    assert.ok(alerts.every((item) => !item.title.includes('负重轮轴承')))
    assert.ok(batches.every((item) => item.qualityScore < 85))
  })

  it('首页摘要取自当前数据集，不使用固定模型版本', () => {
    const stats = buildOverviewStats(dataset)

    assert.equal(stats.telemetryCount, dataset.telemetry.length)
    assert.equal(stats.vehicleCount, dataset.vehicles.length)
    assert.match(stats.pipeline[0][2], new RegExp(String(dataset.dataBatches.length)))
    assert.equal(stats.modelLabel, '演示数据')
  })
})
