import { createRouter, createWebHashHistory, createWebHistory } from 'vue-router'

import { historyModeForProtocol } from '../domain/desktopRuntime'

import DashboardView from '../views/DashboardView.vue'
import AlertsView from '../views/AlertsView.vue'
import AssessmentView from '../views/AssessmentView.vue'
import DataGovernanceView from '../views/DataGovernanceView.vue'
import DiagnosisView from '../views/DiagnosisView.vue'
import EquipmentView from '../views/EquipmentView.vue'
import MonitoringView from '../views/MonitoringView.vue'
import ModulePlaceholderView from '../views/ModulePlaceholderView.vue'
import MaintenanceView from '../views/MaintenanceView.vue'
import KnowledgeView from '../views/KnowledgeView.vue'
import ModelsView from '../views/ModelsView.vue'
import PredictionView from '../views/PredictionView.vue'
import ReportView from '../views/ReportView.vue'
import SystemManagementView from '../views/SystemManagementView.vue'

export const moduleRoutes = [
  { path: '/data', label: '数据治理', step: '02' },
  { path: '/monitoring', label: '状态监测', step: '03' },
  { path: '/assessment', label: '健康评估', step: '04' },
  { path: '/diagnosis', label: '故障诊断', step: '05' },
  { path: '/prediction', label: '寿命预测', step: '06' },
  { path: '/alerts', label: '预警中心', step: '07' },
  { path: '/maintenance', label: '维修保障', step: '08' },
  { path: '/report', label: '健康分析报告', step: '12' },
  { path: '/knowledge', label: '知识中心', step: '09' },
  { path: '/models', label: 'AI算法模型', step: '10' },
  { path: '/system', label: '系统管理', step: '11' },
]

export const router = createRouter({
  history: historyModeForProtocol(window.location.protocol) === 'hash' ? createWebHashHistory() : createWebHistory(),
  routes: [
    { path: '/', name: 'dashboard', component: DashboardView },
    // 官网 landing.html「预约演示」经 index.html 进入时（history 模式），重定向回主页
    { path: '/index.html', redirect: '/' },
    { path: '/equipment', name: 'equipment', component: EquipmentView },
    { path: '/data', name: 'data', component: DataGovernanceView },
    { path: '/monitoring', name: 'monitoring', component: MonitoringView },
    { path: '/assessment', name: 'assessment', component: AssessmentView },
    { path: '/diagnosis', name: 'diagnosis', component: DiagnosisView },
    { path: '/prediction', name: 'prediction', component: PredictionView },
    { path: '/alerts', name: 'alerts', component: AlertsView },
    { path: '/maintenance', name: 'maintenance', component: MaintenanceView },
    { path: '/report', name: 'report', component: ReportView },
    { path: '/knowledge', name: 'knowledge', component: KnowledgeView },
    { path: '/models', name: 'models', component: ModelsView },
    { path: '/system', name: 'system', component: SystemManagementView },
    ...moduleRoutes.filter((item) => !['/data', '/monitoring', '/assessment', '/diagnosis', '/prediction', '/alerts', '/maintenance', '/report', '/knowledge', '/models', '/system'].includes(item.path)).map((item) => ({
      path: item.path,
      component: ModulePlaceholderView,
      props: { title: item.label, step: item.step },
    })),
  ],
})
