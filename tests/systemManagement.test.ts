import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { applySystemSettings, createSystemManagementSnapshot } from '../src/domain/systemManagement.ts'

describe('系统管理', () => {
  it('提供组织、账号、数据源、运行参数和审计信息', () => {
    const snapshot = createSystemManagementSnapshot()

    assert.ok(snapshot.organizations.length >= 4)
    assert.ok(snapshot.accounts.length >= 5)
    assert.ok(snapshot.dataSources.length >= 4)
    assert.ok(snapshot.auditEvents.length >= 6)
  })

  it('保存系统参数时校验同步周期和数据保留期限并形成审计事件', () => {
    const snapshot = createSystemManagementSnapshot()
    const next = applySystemSettings(snapshot, { syncIntervalMinutes: 30, retentionDays: 1095, alertThreshold: 68 })

    assert.equal(next.settings.syncIntervalMinutes, 30)
    assert.equal(next.settings.retentionDays, 1095)
    assert.equal(next.auditEvents[0].action, '修改运行参数')
    assert.throws(() => applySystemSettings(snapshot, { syncIntervalMinutes: 3 }), /同步周期/)
  })
})
