import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { generateDemoDataset } from '../src/data/generateDemoDataset.ts'
import {
  algorithmCapabilities,
  appendHealthSubmission,
  buildAlgorithmExperiment,
  buildSampleCsv,
  sampleDatasetCatalog,
} from '../src/domain/algorithmCenter.ts'

describe('AI 算法模型中心', () => {
  const dataset = generateDemoDataset()

  it('集中列出六类 AI 能力，并明确区分可运行基线与规划模型', () => {
    assert.equal(algorithmCapabilities.length, 6)
    assert.deepEqual(algorithmCapabilities.map((item) => item.category), [
      'AI感知', 'AI数据处理', 'AI评价', 'AI预测', 'AI泛化', 'AI知识',
    ])
    assert.ok(algorithmCapabilities.some((item) => item.status === '可运行基线'))
    assert.ok(algorithmCapabilities.some((item) => item.status === '规划能力'))
  })

  it('加载不同样例会产生不同且可追溯的融合结果', () => {
    const normal = buildAlgorithmExperiment(dataset, 'normal')
    const bearing = buildAlgorithmExperiment(dataset, 'bearing')
    const sensor = buildAlgorithmExperiment(dataset, 'sensor')

    assert.equal(normal.sampleId, 'normal')
    assert.equal(bearing.sampleId, 'bearing')
    assert.ok(bearing.healthScore < normal.healthScore)
    assert.ok(bearing.remainingHours !== normal.remainingHours)
    assert.equal(sensor.lifeApplicable, false)
    assert.match(sensor.boundary, /传感器|暂停/)
    assert.ok(bearing.inputs.telemetryCount > 0)
    assert.ok(bearing.contributions.reduce((sum, item) => sum + item.weight, 0) === 100)
    assert.notDeepEqual(normal, bearing)
    assert.deepEqual(bearing, buildAlgorithmExperiment(dataset, 'bearing'))
  })

  it('每套内置样例都能导出带记录的 CSV', () => {
    assert.ok(sampleDatasetCatalog.length >= 3)
    for (const sample of sampleDatasetCatalog) {
      const csv = buildSampleCsv(dataset, sample.id)
      assert.match(csv, /^timestamp,vehicle_id,metric,value,operating_mode/m)
      assert.ok(csv.trim().split('\n').length > 20)
    }
  })

  it('健康上报形成待复核记录，不直接改写模型或审核真值', () => {
    const next = appendHealthSubmission(dataset, {
      vehicleId: 'VEH-001',
      symptom: '行进时右侧负重轮异响',
      reporter: '测试上报员',
      modalities: ['人工记录', '声音'],
    })

    assert.equal(next.ingestionRecords.length, dataset.ingestionRecords.length + 1)
    assert.equal(next.ingestionRecords.at(-1)?.status, '待复核')
    assert.equal(next.trainingSamples.at(-1)?.reviewStatus, '待审核')
    assert.deepEqual(next.modelArtifacts, dataset.modelArtifacts)
    assert.deepEqual(next.assessments, dataset.assessments)
  })
})
