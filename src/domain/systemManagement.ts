import { appendAudit } from './audit.ts'
import type { DemoDataset, DemoSettings } from './demo.ts'

export function applyDemoSettings(dataset: DemoDataset, patch: Partial<DemoSettings>, operator = '系统管理员'): DemoDataset {
  const settings = { ...dataset.settings, ...patch, diagnosisCertaintyThreshold: dataset.settings.diagnosisCertaintyThreshold }
  if (settings.syncIntervalMinutes < 15 || settings.syncIntervalMinutes > 1440) throw new Error('同步周期应为 15–1440 分钟')
  if (settings.rawRetentionDays < 30) throw new Error('原始数据保留不少于30天')
  if (settings.resultRetentionDays < 1095) throw new Error('特征与评估结果保留不少于3年')
  if (settings.alertThreshold < 40 || settings.alertThreshold > 95) throw new Error('预警阈值应为 40–95 分')
  return appendAudit({ ...dataset, settings }, { action: '修改运行参数', operator, target: '原始数据保留、结果保留与同步周期' })
}
