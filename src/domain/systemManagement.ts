export interface SystemSettings {
  syncIntervalMinutes: number
  retentionDays: number
  alertThreshold: number
  auditEnabled: boolean
  offlineMode: boolean
}

export interface SystemManagementSnapshot {
  settings: SystemSettings
  organizations: Array<{ id: string; name: string; code: string; equipmentCount: number; status: '启用' | '停用' }>
  accounts: Array<{ id: string; name: string; role: string; organization: string; lastActive: string; status: '正常' | '锁定' }>
  dataSources: Array<{ id: string; name: string; protocol: string; interval: string; lastSync: string; status: '正常' | '关注' }>
  auditEvents: Array<{ id: string; action: string; operator: string; target: string; createdAt: string; result: '成功' | '拒绝' }>
}

export function createSystemManagementSnapshot(): SystemManagementSnapshot {
  return {
    settings: { syncIntervalMinutes: 60, retentionDays: 1095, alertThreshold: 70, auditEnabled: true, offlineMode: true },
    organizations: [
      { id: 'ORG-001', name: '装备保障管理中心', code: 'ZBGLZX', equipmentCount: 40, status: '启用' },
      { id: 'ORG-011', name: '第一装备保障分队', code: 'BZFD-01', equipmentCount: 10, status: '启用' },
      { id: 'ORG-012', name: '第二装备保障分队', code: 'BZFD-02', equipmentCount: 10, status: '启用' },
      { id: 'ORG-013', name: '第三装备保障分队', code: 'BZFD-03', equipmentCount: 10, status: '启用' },
      { id: 'ORG-014', name: '第四装备保障分队', code: 'BZFD-04', equipmentCount: 10, status: '启用' },
    ],
    accounts: [
      { id: 'USR-001', name: '系统管理员', role: '系统管理员', organization: '装备保障管理中心', lastActive: '2026-12-01 09:42', status: '正常' },
      { id: 'USR-002', name: '装备主管', role: '业务管理员', organization: '装备保障管理中心', lastActive: '2026-12-01 09:18', status: '正常' },
      { id: 'USR-011', name: '一分队值班员', role: '监测操作员', organization: '第一装备保障分队', lastActive: '2026-12-01 08:55', status: '正常' },
      { id: 'USR-012', name: '二分队维修员', role: '维修人员', organization: '第二装备保障分队', lastActive: '2026-11-30 17:31', status: '正常' },
      { id: 'USR-013', name: '临时检修账号', role: '维修人员', organization: '第三装备保障分队', lastActive: '2026-11-28 14:20', status: '锁定' },
    ],
    dataSources: [
      { id: 'SRC-CAN-01', name: '车载总线批次接入', protocol: 'CAN / 文件批次', interval: '60 分钟', lastSync: '2026-12-01 09:00', status: '正常' },
      { id: 'SRC-SEN-01', name: '传感器数据接入', protocol: 'CSV / SFTP', interval: '60 分钟', lastSync: '2026-12-01 09:02', status: '正常' },
      { id: 'SRC-DTC-01', name: '故障码数据接入', protocol: 'JSON / 文件批次', interval: '60 分钟', lastSync: '2026-12-01 09:00', status: '正常' },
      { id: 'SRC-MAN-01', name: '人工多模态上报', protocol: '表单 / 附件', interval: '按需', lastSync: '2026-12-01 08:47', status: '关注' },
    ],
    auditEvents: [
      { id: 'LOG-120106', action: '模型版本发布', operator: '系统管理员', target: 'HI-3.2.6', createdAt: '2026-12-01 09:36:18', result: '成功' },
      { id: 'LOG-120105', action: '维修工单派发', operator: '装备主管', target: 'WO-0061', createdAt: '2026-12-01 09:21:44', result: '成功' },
      { id: 'LOG-120104', action: '账号权限校验', operator: '临时检修账号', target: '系统参数', createdAt: '2026-12-01 08:58:20', result: '拒绝' },
      { id: 'LOG-120103', action: '数据批次复核', operator: '一分队值班员', target: 'BAT-0188', createdAt: '2026-12-01 08:46:05', result: '成功' },
      { id: 'LOG-120102', action: '知识条目审核', operator: '装备主管', target: 'KB-008', createdAt: '2026-12-01 08:32:11', result: '成功' },
      { id: 'LOG-120101', action: '系统登录', operator: '系统管理员', target: '管理终端', createdAt: '2026-12-01 08:00:03', result: '成功' },
    ],
  }
}

export function applySystemSettings(snapshot: SystemManagementSnapshot, patch: Partial<SystemSettings>): SystemManagementSnapshot {
  const settings = { ...snapshot.settings, ...patch }
  if (settings.syncIntervalMinutes < 15 || settings.syncIntervalMinutes > 1440) throw new Error('同步周期应为 15–1440 分钟')
  if (settings.retentionDays < 180 || settings.retentionDays > 3650) throw new Error('数据保留期限应为 180–3650 天')
  if (settings.alertThreshold < 40 || settings.alertThreshold > 95) throw new Error('预警阈值应为 40–95 分')
  return {
    ...snapshot,
    settings,
    auditEvents: [{ id: `LOG-${120100 + snapshot.auditEvents.length + 1}`, action: '修改运行参数', operator: '系统管理员', target: '数据同步与预警策略', createdAt: '2026-12-01 09:48:00', result: '成功' }, ...snapshot.auditEvents],
  }
}
