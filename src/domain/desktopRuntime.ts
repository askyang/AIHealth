export type RouterHistoryMode = 'hash' | 'web'

export function historyModeForProtocol(protocol: string): RouterHistoryMode {
  return protocol === 'file:' ? 'hash' : 'web'
}
