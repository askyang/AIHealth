import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { generateDemoDataset } from '../src/data/generateDemoDataset.ts'
import {
  createHealthTrainingSet,
  createInitialHealthModel,
  evaluateHealthModel,
  parseLabeledTelemetryCsv,
  predictVehicleHealth,
  splitHealthTrainingSamples,
  trainHealthModelEpoch,
} from '../src/domain/trainableHealthModel.ts'

describe('可训练健康异常模型', () => {
  const dataset = generateDemoDataset()

  it('从真实遥测批次构造同时包含正常和异常的训练样本', () => {
    const samples = createHealthTrainingSet(dataset)
    assert.ok(samples.length >= 100)
    assert.ok(samples.some((sample) => sample.label === 0))
    assert.ok(samples.some((sample) => sample.label === 1))
    assert.equal(samples[0].features.length, 5)
  })

  it('训练和验证集合都保留正常与异常标签', () => {
    const split = splitHealthTrainingSamples(createHealthTrainingSet(dataset))
    for (const samples of [split.training, split.validation]) {
      assert.ok(samples.some((sample) => sample.label === 0))
      assert.ok(samples.some((sample) => sample.label === 1))
    }
  })

  it('真实迭代会降低损失，并区分正常与轴承退化装备', () => {
    const samples = createHealthTrainingSet(dataset)
    let model = createInitialHealthModel(samples, '0.2.0')
    const initial = evaluateHealthModel(model, samples)
    for (let epoch = 0; epoch < 80; epoch += 1) model = trainHealthModelEpoch(model, samples, 0.18)
    const trained = evaluateHealthModel(model, samples)

    assert.ok(trained.loss < initial.loss)
    assert.ok(trained.accuracy >= 0.8)
    assert.ok(trained.recall >= 0.8)
    const normalId = dataset.vehicles.find((vehicle) => vehicle.scenarioId === '正常训练')!.id
    const bearingId = dataset.vehicles.find((vehicle) => vehicle.scenarioId === '负重轮轴承渐变退化')!.id
    const normal = predictVehicleHealth(model, dataset, normalId)
    const bearing = predictVehicleHealth(model, dataset, bearingId)
    assert.ok(bearing.anomalyProbability > normal.anomalyProbability)
    assert.equal(bearing.modelVersion, '0.2.0')
  })

  it('带标签 CSV 能成为新增训练样本，缺少标签时明确拒绝', () => {
    const csv = [
      'timestamp,vehicle_id,metric,value,operating_mode,label',
      '2026-12-02T08:00:00Z,NEW-001,振动烈度,2.1,稳定,0',
      '2026-12-02T08:00:01Z,NEW-001,机油温度,78,稳定,0',
      '2026-12-02T08:00:02Z,NEW-001,系统压力,5.2,稳定,0',
      '2026-12-02T08:00:03Z,NEW-001,母线电压,27.4,稳定,0',
      '2026-12-02T08:00:04Z,NEW-001,转速,1450,稳定,0',
    ].join('\n')
    const samples = parseLabeledTelemetryCsv(csv)
    assert.equal(samples.length, 1)
    assert.equal(samples[0].source, '用户CSV')
    assert.throws(() => parseLabeledTelemetryCsv(csv.replace(',label', '')), /label/)
  })
})
