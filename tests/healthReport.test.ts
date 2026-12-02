import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { generateDemoDataset } from '../src/data/generateDemoDataset.ts'
import { canAmendReport } from '../src/domain/access.ts'
import { amendHealthReport, buildHealthReport, recordReportGenerated, REPORT_SAMPLE_VEHICLE_ID } from '../src/domain/healthReport.ts'
import { SENSOR_VEHICLE_ID } from '../src/domain/scenarios.ts'

const dataset = generateDemoDataset(20261201)

describe('健康分析报告', () => {
  it('样张装备重复生成同一份报告，并写出两项缺口和不能无条件出动', () => {
    const first = buildHealthReport(dataset, REPORT_SAMPLE_VEHICLE_ID)
    const second = buildHealthReport(dataset, REPORT_SAMPLE_VEHICLE_ID)
    const vehicle = dataset.vehicles.find((item) => item.id === REPORT_SAMPLE_VEHICLE_ID)
    const assessment = dataset.assessments.filter((item) => item.vehicleId === REPORT_SAMPLE_VEHICLE_ID).at(-1)

    assert.deepEqual(first, second)
    assert.equal(dataset.vehicles.length, 40)
    assert.equal(vehicle?.name, '04A履带步兵战车')
    assert.equal(vehicle?.code, '0426')
    assert.equal(vehicle?.location, '一号保障区')
    assert.equal(vehicle?.taskEnvironment, '高原、高粉尘')
    assert.equal(first.title, 'ZBD-04A履带步兵战车健康分析报告')
    assert.equal(first.overview.status, '状态正常')
    assert.equal(first.overview.healthScore, assessment?.score)
    assert.equal(first.overview.healthScore, vehicle?.healthScore)
    assert.notEqual(first.overview.healthScore, 89)
    assert.equal(first.riskLevel, '中')
    assert.deepEqual(first.knowledge.map((item) => item.id), ['KB-011', 'KB-012'])
    assert.equal(first.knowledge.every((item) => item.excerpt.length > 0 && item.location.length > 0), true)
    assert.equal(first.gaps.some((item) => item.includes('授权维护周期')), true)
    assert.equal(first.gaps.some((item) => item.includes('滤清器压差')), true)
    assert.equal(first.systemJudgment, '当前台账未记录已发生故障，但在执行高原或高粉尘任务前仍需完成专项检查；授权维护周期和该车近期滤清器压差数据尚未取得，不能据此认定可无条件出动。')
    assert.equal(first.ledger.some((item) => item.label === '累计运行时间' || item.label === '累计行驶里程'), false)
    assert.equal(first.ledger.some((item) => item.label === '母线电压'), true)
    assert.equal(first.ledger.some((item) => item.label === '已完成任务'), true)
    assert.equal(first.ledger.some((item) => item.label === '累计运行时间'), false)
    assert.equal(first.overview.unitName, '第1装备保障分队')
    assert.equal(first.overview.taskEnvironment, '高原、高粉尘')
    assert.equal(first.systems.length > 0, true)
    assert.equal(first.alerts.some((item) => item.level === '提示' || item.level === '注意' || item.level === '警告' || item.level === '紧急'), true)
    assert.equal(first.ledger.every((item) => item.status.length > 0), true)
    assert.doesNotMatch(first.judgment, /确定故障|699\.7|3016/)
    assert.equal(first.reasons.some((item) => item.id.startsWith('ALT-')), true)
    assert.equal(first.credibility.confidence, assessment?.confidence)
    assert.match(first.credibility.confidenceText, /置信度/)
    assert.match(first.credibility.accuracyText, /准确度未确认/)
    assert.equal(first.credibility.sources.some((item) => item.startsWith('KB-011')), true)
    assert.equal(first.credibility.sources.some((item) => item.startsWith('KB-012')), true)
    assert.match(first.credibility.missingText, /滤清器压差/)
    assert.match(first.credibility.conflictText, /本次没有来源冲突/)
    assert.doesNotMatch(`${first.credibility.confidenceText}${first.credibility.accuracyText}`, /98%|60%/)
  })

  it('传感器异常不写成部件故障，暂停时不给剩余小时', () => {
    const report = buildHealthReport(dataset, SENSOR_VEHICLE_ID)
    assert.match(report.judgment, /不能判定为部件故障/)
    assert.doesNotMatch(report.judgment, /确定故障|存在渐变退化/)
    assert.equal(report.lifeApplicable, false)
    assert.equal(report.remainingHours, null)
    assert.match(report.lifeNote, /暂停/)
  })

  it('待审核知识不进入报告，关闭预警后不再引用', () => {
    const hidden = {
      ...dataset,
      knowledgeEntries: dataset.knowledgeEntries.map((item) => item.id === 'KB-011' ? { ...item, reviewStatus: '待审核' as const } : item),
    }
    const report = buildHealthReport(hidden, REPORT_SAMPLE_VEHICLE_ID)
    assert.equal(report.knowledge.some((item) => item.id === 'KB-011'), false)
    assert.equal(report.knowledge.some((item) => item.id === 'KB-012'), true)

    const openId = buildHealthReport(dataset, REPORT_SAMPLE_VEHICLE_ID).reasons.find((item) => item.id.startsWith('ALT-'))?.id
    const closed = {
      ...dataset,
      alerts: dataset.alerts.map((item) => item.id === openId ? { ...item, status: '已关闭' as const } : item),
    }
    assert.equal(buildHealthReport(closed, REPORT_SAMPLE_VEHICLE_ID).reasons.some((item) => item.id === openId), false)
  })

  it('改正只改判断文字，重置后恢复系统初稿', () => {
    const before = buildHealthReport(dataset, REPORT_SAMPLE_VEHICLE_ID)
    const amended = amendHealthReport(dataset, REPORT_SAMPLE_VEHICLE_ID, '人工改正：仍不能据此认定可无条件出动。', '装备主管')
    const after = buildHealthReport(amended, REPORT_SAMPLE_VEHICLE_ID)
    assert.deepEqual(after.ledger, before.ledger)
    assert.equal(after.systemJudgment, before.systemJudgment)
    assert.equal(after.judgment, '人工改正：仍不能据此认定可无条件出动。')
    assert.equal(amended.auditEvents[0]?.action, '改正报告')
    assert.deepEqual(amended.knowledgeEntries, dataset.knowledgeEntries)
    assert.equal(amended.modelArtifacts.find((item) => item.version === '0.1.1')?.metrics.accuracy, dataset.modelArtifacts.find((item) => item.version === '0.1.1')?.metrics.accuracy)
    const feedback = amended.trainingSamples.find((item) => item.id === `SMP-EXP-${REPORT_SAMPLE_VEHICLE_ID}`)
    assert.equal(feedback?.reviewStatus, '待审核')
    assert.equal(feedback?.label, '专家改正，待反哺')
    assert.match(after.credibility.feedbackText, /待审核/)

    const reset = generateDemoDataset(20261201)
    assert.equal(reset.reportAmendments.length, 0)
    assert.equal(buildHealthReport(reset, REPORT_SAMPLE_VEHICLE_ID).judgment, before.systemJudgment)
    assert.deepEqual(reset.vehicles, dataset.vehicles)
  })

  it('部件退化和传感器异常同时出现时标明来源冲突', () => {
    const sensor = dataset.diagnoses.find((item) => item.vehicleId === SENSOR_VEHICLE_ID && item.kind === '传感器异常')
    const component = dataset.diagnoses.find((item) => item.kind === '部件退化')
    if (!sensor || !component) throw new Error('缺少冲突用例')
    const mixed = {
      ...dataset,
      diagnoses: [...dataset.diagnoses, { ...component, id: 'DIA-MIX', vehicleId: SENSOR_VEHICLE_ID }],
    }
    const report = buildHealthReport(mixed, SENSOR_VEHICLE_ID)
    assert.match(report.credibility.conflictText, /来源冲突/)
    assert.match(report.credibility.conflictText, /不能合并成确定故障/)
    assert.match(report.judgment, /不能判定为部件故障/)
  })

  it('生成报告使用已发布的健康评估模型版本', () => {
    const recorded = recordReportGenerated(dataset, REPORT_SAMPLE_VEHICLE_ID, '装备主管')
    const run = recorded.modelRuns.at(-1)
    assert.equal(run?.modelVersion, '0.1.1')
    assert.equal(recorded.modelArtifacts.some((item) => item.version === run?.modelVersion && item.modelType === '健康评估'), true)
    assert.equal(recorded.auditEvents[0]?.action, '生成报告')
    assert.equal(canAmendReport('装备机关'), true)
    assert.equal(canAmendReport('修理分队'), true)
    assert.equal(canAmendReport('使用分队'), false)
    assert.equal(canAmendReport('安全审计员'), false)
  })
})
