import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { generateDemoDataset } from '../src/data/generateDemoDataset.ts'
import { applyDemoSettings } from '../src/domain/systemManagement.ts'

describe('系统管理', () => {
  const dataset = generateDemoDataset()

  it('组织、账号、数据源和审计都在同一份演示数据里', () => {
    assert.ok(dataset.organizations.length >= 4)
    assert.ok(dataset.accounts.length >= 7)
    assert.ok(dataset.dataSources.length >= 4)
    assert.ok(dataset.auditEvents.length >= 6)
    assert.equal(dataset.settings.diagnosisCertaintyThreshold, null)
  })

  it('保存系统参数时校验同步周期和分类保留期限并形成审计事件', () => {
    const next = applyDemoSettings(dataset, { syncIntervalMinutes: 30, rawRetentionDays: 30, resultRetentionDays: 1095, alertThreshold: 68 })

    assert.equal(next.settings.syncIntervalMinutes, 30)
    assert.equal(next.settings.rawRetentionDays, 30)
    assert.equal(next.settings.resultRetentionDays, 1095)
    assert.equal(next.auditEvents[0].action, '修改运行参数')
    assert.throws(() => applyDemoSettings(dataset, { syncIntervalMinutes: 3 }), /同步周期/)
    assert.throws(() => applyDemoSettings(dataset, { rawRetentionDays: 7 }), /30/)
    assert.throws(() => applyDemoSettings(dataset, { resultRetentionDays: 30 }), /3年/)
  })
})
