import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { generateDemoDataset } from '../src/data/generateDemoDataset.ts'

describe('generateDemoDataset', () => {
  it('生成不少于 1000 条跨模块关联的核心业务记录', () => {
    const dataset = generateDemoDataset()
    const coreRecordCount =
      dataset.missions.length +
      dataset.dataBatches.length +
      dataset.assessments.length +
      dataset.diagnoses.length +
      dataset.predictions.length +
      dataset.alerts.length +
      dataset.workOrders.length +
      dataset.modelRuns.length

    assert.ok(coreRecordCount >= 1000)
    assert.ok(dataset.telemetry.length >= 50_000)
  })

  it('覆盖 4 类车型和 40 台装备', () => {
    const dataset = generateDemoDataset()
    const vehicleTypeIds = new Set(dataset.vehicles.map((vehicle) => vehicle.typeId))

    assert.equal(dataset.vehicleTypes.length, 4)
    assert.equal(dataset.vehicles.length, 40)
    assert.equal(vehicleTypeIds.size, 4)
  })

  it('所有业务记录均可追溯至车辆和完整业务链', () => {
    const dataset = generateDemoDataset()
    const vehicleIds = new Set(dataset.vehicles.map((vehicle) => vehicle.id))
    const missionIds = new Set(dataset.missions.map((mission) => mission.id))
    const batchIds = new Set(dataset.dataBatches.map((batch) => batch.id))
    const alertIds = new Set(dataset.alerts.map((alert) => alert.id))

    assert.ok(dataset.dataBatches.every((batch) => vehicleIds.has(batch.vehicleId)))
    assert.ok(dataset.assessments.every((item) => batchIds.has(item.dataBatchId)))
    assert.ok(dataset.diagnoses.every((item) => missionIds.has(item.missionId)))
    assert.ok(dataset.workOrders.every((item) => alertIds.has(item.alertId)))
    assert.ok(dataset.modelRuns.every((item) => item.isMock && item.evidence.length > 0))
  })

  it('使用固定种子时重复生成结果一致', () => {
    const first = generateDemoDataset(20261201)
    const second = generateDemoDataset(20261201)

    assert.deepEqual(second, first)
  })
})
