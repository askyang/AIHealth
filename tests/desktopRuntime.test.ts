import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { historyModeForProtocol } from '../src/domain/desktopRuntime.ts'

describe('Windows 桌面运行时', () => {
  it('本地文件使用 hash 路由，网页继续使用普通路由', () => {
    assert.equal(historyModeForProtocol('file:'), 'hash')
    assert.equal(historyModeForProtocol('https:'), 'web')
    assert.equal(historyModeForProtocol('http:'), 'web')
  })
})
