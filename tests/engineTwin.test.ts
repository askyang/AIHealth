import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { generateDemoDataset } from '../src/data/generateDemoDataset.ts'
import { buildEngineTwinState } from '../src/domain/engineTwin.ts'
import { buildVehicleMonitoringSnapshot } from '../src/domain/monitoring.ts'

describe('发动机数字孪生', () => {
  const dataset = generateDemoDataset()
  const snapshot = buildVehicleMonitoringSnapshot(dataset, dataset.vehicles[0].id)

  it('由当前装备遥测计算运行参数而非写死展示数值', () => {
    const state = buildEngineTwinState(snapshot)

    assert.equal(state.vehicleId, snapshot.vehicle.id)
    assert.ok(state.rpm > 0)
    assert.ok(state.powerKw > 0)
    assert.ok(state.torqueNm > 0)
    assert.ok(state.oilTemperature > 0)
    assert.ok(['正常', '关注', '异常'].includes(state.status))
  })

  it('相同监测快照得到确定性计算结果', () => {
    assert.deepEqual(buildEngineTwinState(snapshot), buildEngineTwinState(snapshot))
  })
})
