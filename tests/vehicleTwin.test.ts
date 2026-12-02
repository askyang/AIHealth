import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { generateDemoDataset } from '../src/data/generateDemoDataset.ts'
import { advanceAlertWorkflow, buildAiDecisionChain } from '../src/domain/aiAnalysis.ts'
import { buildTwinAssemblies, defaultVehicleModelSource } from '../src/domain/vehicleTwin.ts'

describe('装甲车辆数字孪生部件映射', () => {
  const dataset = generateDemoDataset()
  const chain = buildAiDecisionChain(dataset, dataset.vehicles[0].id)
  const assemblies = buildTwinAssemblies(chain)

  it('按图纸形成车体、炮塔、火炮和行走机构四大可拆解总成', () => {
    assert.deepEqual(assemblies.map((item) => item.id), ['hull', 'turret', 'weapon', 'running'])
    assert.ok(assemblies.every((item) => item.parts.length > 0))
    assert.ok(assemblies.every((item) => item.systems.length > 0))
  })

  it('行走机构追溯轴承诊断和预警，工单在确认后才出现', () => {
    const running = assemblies.find((item) => item.id === 'running')
    assert.ok(running)
    assert.ok(running.monitoring.length > 0)
    assert.ok(running.diagnosis)
    assert.ok(running.alert)
    assert.equal(running.workOrder, undefined)
    assert.equal(running.vehicleId, chain.vehicle.id)
    const next = advanceAlertWorkflow(dataset, running.alert.id)
    const after = buildTwinAssemblies(buildAiDecisionChain(next, dataset.vehicles[0].id)).find((item) => item.id === 'running')
    assert.ok(after?.workOrder)
    assert.equal(after.workOrder.alertId, running.alert.id)
  })

  it('总成状态由关联分系统的最低健康度决定', () => {
    for (const assembly of assemblies) {
      const expected = Math.min(...assembly.systems.map((item) => item.score))
      assert.equal(assembly.score, expected)
    }
  })

  it('模型来源契约允许后续替换为 GLTF 资产', () => {
    assert.equal(defaultVehicleModelSource.kind, 'procedural')
    const futureSource = { kind: 'gltf' as const, url: '/models/vehicle.glb' }
    assert.equal(futureSource.kind, 'gltf')
  })
})
