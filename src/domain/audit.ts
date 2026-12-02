import type { DemoDataset } from './demo.ts'

export function appendAudit(dataset: DemoDataset, event: { action: string; operator: string; target: string; result?: '成功' | '拒绝' }): DemoDataset {
  if (!dataset.settings.auditEnabled) return dataset
  return {
    ...dataset,
    auditEvents: [{
      id: `LOG-OP-${String(dataset.auditEvents.length + 1).padStart(4, '0')}`,
      action: event.action,
      operator: event.operator,
      target: event.target,
      createdAt: '2026-12-02T00:00:00.000Z',
      result: event.result ?? '成功',
    }, ...dataset.auditEvents],
  }
}
