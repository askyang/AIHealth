import type { DemoDataset, DemoRole, Vehicle } from './demo.ts'

export type { DemoRole }

export const demoRoles: DemoRole[] = ['使用分队', '修理分队', '装备机关', '科研人员', '系统管理员', '安全保密管理员', '安全审计员']

const businessPaths = ['/', '/equipment', '/data', '/monitoring', '/assessment', '/diagnosis', '/prediction', '/alerts', '/maintenance', '/report', '/knowledge']

export const rolePaths: Record<DemoRole, string[]> = {
  使用分队: ['/', '/equipment', '/monitoring', '/alerts', '/report'],
  修理分队: ['/', '/equipment', '/data', '/monitoring', '/diagnosis', '/alerts', '/maintenance', '/report'],
  装备机关: [...businessPaths, '/models'],
  科研人员: ['/', '/assessment', '/diagnosis', '/prediction', '/knowledge', '/models', '/report'],
  系统管理员: ['/', '/equipment', '/system', '/models'],
  安全保密管理员: ['/', '/system'],
  安全审计员: ['/', '/system'],
}

export function canPublishModel(role: DemoRole) {
  return role === '系统管理员'
}

export function canAmendReport(role: DemoRole) {
  return role === '装备机关' || role === '修理分队'
}

export function seesAllVehicles(role: DemoRole) {
  return role !== '使用分队' && role !== '修理分队'
}

export function visibleVehiclesFor(dataset: Pick<DemoDataset, 'vehicles' | 'accounts'>, accountId: string): Vehicle[] {
  const account = dataset.accounts.find((item) => item.id === accountId)
  if (!account || seesAllVehicles(account.role)) return dataset.vehicles
  return dataset.vehicles.filter((vehicle) => vehicle.unitName === account.organization)
}
