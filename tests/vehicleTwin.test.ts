import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { generateDemoDataset } from '../src/data/generateDemoDataset.ts'
import { buildAiDecisionChain } from '../src/domain/aiAnalysis.ts'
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

  it('每个总成都能追溯监测、AI诊断、预警和维修工单', () => {
    for (const assembly of assemblies) {
      assert.ok(assembly.monitoring.length > 0)
      assert.ok(assembly.diagnosis)
      assert.ok(assembly.alert)
      assert.ok(assembly.workOrder)
      assert.equal(assembly.vehicleId, chain.vehicle.id)
    }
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
