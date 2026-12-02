import type { Account, AuditEvent, DataSource, DemoSettings, Organization } from './demo.ts'

export function createDemoAdministration(): {
  organizations: Organization[]
  accounts: Account[]
  dataSources: DataSource[]
  settings: DemoSettings
  auditEvents: AuditEvent[]
} {
  return {
    settings: {
      syncIntervalMinutes: 60,
      rawRetentionDays: 30,
      resultRetentionDays: 1095,
      alertThreshold: 70,
      diagnosisCertaintyThreshold: null,
      auditEnabled: true,
      offlineMode: true,
    },
    organizations: [
      { id: 'ORG-001', name: '装备保障管理中心', code: 'ZBGLZX', equipmentCount: 40, status: '启用' },
      { id: 'ORG-011', name: '第1装备保障分队', code: 'BZFD-01', equipmentCount: 10, status: '启用' },
      { id: 'ORG-012', name: '第2装备保障分队', code: 'BZFD-02', equipmentCount: 10, status: '启用' },
      { id: 'ORG-013', name: '第3装备保障分队', code: 'BZFD-03', equipmentCount: 10, status: '启用' },
      { id: 'ORG-014', name: '第4装备保障分队', code: 'BZFD-04', equipmentCount: 10, status: '启用' },
    ],
    accounts: [
      { id: 'USR-UNIT', name: '一分队使用员', role: '使用分队', organization: '第1装备保障分队', lastActive: '2026-12-01 08:55', status: '正常' },
      { id: 'USR-REPAIR', name: '一分队修理员', role: '修理分队', organization: '第1装备保障分队', lastActive: '2026-12-01 09:05', status: '正常' },
      { id: 'USR-ORG', name: '装备主管', role: '装备机关', organization: '装备保障管理中心', lastActive: '2026-12-01 09:18', status: '正常' },
      { id: 'USR-SCI', name: '科研分析员', role: '科研人员', organization: '装备保障管理中心', lastActive: '2026-12-01 09:20', status: '正常' },
      { id: 'USR-ADMIN', name: '系统管理员', role: '系统管理员', organization: '装备保障管理中心', lastActive: '2026-12-01 09:42', status: '正常' },
      { id: 'USR-SEC', name: '安全保密管理员', role: '安全保密管理员', organization: '装备保障管理中心', lastActive: '2026-12-01 09:10', status: '正常' },
      { id: 'USR-AUD', name: '安全审计员', role: '安全审计员', organization: '装备保障管理中心', lastActive: '2026-12-01 09:12', status: '正常' },
    ],
    dataSources: [
      { id: 'SRC-CAN-01', name: '车载总线批次接入', protocol: 'CAN / 文件批次', interval: '60 分钟', lastSync: '2026-12-01 09:00', status: '正常' },
      { id: 'SRC-SEN-01', name: '传感器数据接入', protocol: 'CSV / SFTP', interval: '60 分钟', lastSync: '2026-12-01 09:02', status: '正常' },
      { id: 'SRC-DTC-01', name: '故障码数据接入', protocol: 'JSON / 文件批次', interval: '60 分钟', lastSync: '2026-12-01 09:00', status: '正常' },
      { id: 'SRC-MAN-01', name: '人工多模态上报', protocol: '表单 / 附件', interval: '按需', lastSync: '2026-12-01 08:47', status: '关注' },
    ],
    auditEvents: [
      { id: 'LOG-0001', action: '系统登录', operator: '系统管理员', target: '管理终端', createdAt: '2026-12-01 08:00:03', result: '成功' },
      { id: 'LOG-0002', action: '知识条目审核', operator: '装备主管', target: 'KB-008', createdAt: '2026-12-01 08:32:11', result: '成功' },
      { id: 'LOG-0003', action: '数据批次复核', operator: '一分队使用员', target: 'BAT-0188', createdAt: '2026-12-01 08:46:05', result: '成功' },
      { id: 'LOG-0004', action: '账号权限校验', operator: '临时检修账号', target: '系统参数', createdAt: '2026-12-01 08:58:20', result: '拒绝' },
      { id: 'LOG-0005', action: '查看审计日志', operator: '安全审计员', target: '审计日志', createdAt: '2026-12-01 09:12:00', result: '成功' },
      { id: 'LOG-0006', action: '查看运行参数', operator: '安全保密管理员', target: '运行参数', createdAt: '2026-12-01 09:16:00', result: '成功' },
    ],
  }
}
