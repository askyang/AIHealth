import { computed, shallowRef } from 'vue'
import { defineStore } from 'pinia'

import { generateDemoDataset } from '../data/generateDemoDataset'
import { visibleVehiclesFor } from '../domain/access'
import { advanceAlertWorkflow } from '../domain/aiAnalysis'
import { appendHealthSubmission, buildAlgorithmExperiment, type SampleDatasetId } from '../domain/algorithmCenter'
import { demoGuideSteps } from '../domain/demoGuide'
import { publishModelVersion, rollbackModelVersion } from '../domain/knowledgeModels'
import { amendHealthReport, recordReportGenerated } from '../domain/healthReport'
import { advanceMaintenanceWorkflow } from '../domain/maintenance'
import { applyDemoSettings } from '../domain/systemManagement'
import type { DemoSettings } from '../domain/demo'

export const useDemoStore = defineStore('demo', () => {
  const dataset = shallowRef(generateDemoDataset())
  const selectedVehicleId = shallowRef(dataset.value.vehicles[0].id)
  const activeAccountId = shallowRef('USR-ORG')
  const guideActive = shallowRef(false)
  const guideIndex = shallowRef(0)
  const pendingSensitive = shallowRef<string | null>(null)

  const activeAccount = computed(() => dataset.value.accounts.find((item) => item.id === activeAccountId.value))
  const role = computed(() => activeAccount.value?.role ?? '装备机关')
  const visibleVehicles = computed(() => visibleVehiclesFor(dataset.value, activeAccountId.value))
  const selectedVehicle = computed(() =>
    visibleVehicles.value.find((vehicle) => vehicle.id === selectedVehicleId.value) ?? visibleVehicles.value[0],
  )
  const openAlerts = computed(() => {
    const ids = new Set(visibleVehicles.value.map((vehicle) => vehicle.id))
    return dataset.value.alerts.filter((alert) => ids.has(alert.vehicleId) && alert.status !== '已关闭')
  })
  const activeMissions = computed(() => dataset.value.missions.filter((mission) => mission.status === '进行中'))
  const averageHealth = computed(() => {
    const total = visibleVehicles.value.reduce((sum, vehicle) => sum + vehicle.healthScore, 0)
    return Math.round((total / Math.max(1, visibleVehicles.value.length)) * 10) / 10
  })

  function selectVehicle(vehicleId: string) {
    selectedVehicleId.value = vehicleId
  }

  function selectAccount(accountId: string) {
    activeAccountId.value = accountId
    pendingSensitive.value = null
    if (!visibleVehicles.value.some((vehicle) => vehicle.id === selectedVehicleId.value)) {
      selectedVehicleId.value = visibleVehicles.value[0]?.id ?? selectedVehicleId.value
    }
  }

  function advanceAlert(alertId: string, conclusion?: string) {
    const alert = dataset.value.alerts.find((item) => item.id === alertId)
    const key = `alert:${alertId}`
    if (alert?.status === '处置中' && alert.level === '紧急' && pendingSensitive.value !== key) {
      pendingSensitive.value = key
      return
    }
    dataset.value = advanceAlertWorkflow(dataset.value, alertId, {
      conclusion,
      confirmed: pendingSensitive.value === key,
      operator: activeAccount.value?.name ?? '演示账号',
    })
    pendingSensitive.value = null
  }

  function advanceMaintenance(workOrderId: string) {
    dataset.value = advanceMaintenanceWorkflow(dataset.value, workOrderId)
  }

  function publishModel(modelId: string) {
    const key = `publish:${modelId}`
    if (pendingSensitive.value !== key) {
      pendingSensitive.value = key
      return
    }
    dataset.value = publishModelVersion(dataset.value, modelId, { confirmed: true, operator: activeAccount.value?.name ?? '系统管理员' })
    pendingSensitive.value = null
  }

  function rollbackModel(modelId: string) {
    const key = `rollback:${modelId}`
    if (pendingSensitive.value !== key) {
      pendingSensitive.value = key
      return
    }
    dataset.value = rollbackModelVersion(dataset.value, modelId, { confirmed: true, operator: activeAccount.value?.name ?? '系统管理员' })
    pendingSensitive.value = null
  }

  function saveSettings(patch: Partial<DemoSettings>) {
    dataset.value = applyDemoSettings(dataset.value, patch, activeAccount.value?.name ?? '系统管理员')
  }

  function loadAlgorithmSample(sampleId: SampleDatasetId) {
    const experiment = buildAlgorithmExperiment(dataset.value, sampleId)
    selectedVehicleId.value = experiment.vehicleId
    pendingSensitive.value = null
    return experiment
  }

  function submitHealthReport(input: { vehicleId: string; symptom: string; reporter: string; modalities: Array<'人工记录' | '照片' | '声音'> }) {
    dataset.value = appendHealthSubmission(dataset.value, input)
  }

  function startGuide() {
    const agency = dataset.value.accounts.find((item) => item.role === '装备机关')
    if (agency) activeAccountId.value = agency.id
    selectedVehicleId.value = 'VEH-001'
    guideActive.value = true
    guideIndex.value = 0
    pendingSensitive.value = null
    return demoGuideSteps[0].path
  }

  function nextGuide() {
    if (guideIndex.value >= demoGuideSteps.length - 1) {
      guideActive.value = false
      return null
    }
    guideIndex.value += 1
    return demoGuideSteps[guideIndex.value].path
  }

  function recordReport() {
    const vehicleId = selectedVehicle.value?.id
    if (!vehicleId) return
    dataset.value = recordReportGenerated(dataset.value, vehicleId, activeAccount.value?.name ?? '装备主管')
  }

  function amendReport(judgmentText: string) {
    const vehicleId = selectedVehicle.value?.id
    if (!vehicleId) return
    dataset.value = amendHealthReport(dataset.value, vehicleId, judgmentText, activeAccount.value?.name ?? '装备主管')
  }

  function resetDemo() {
    dataset.value = generateDemoDataset(20261201)
    selectedVehicleId.value = dataset.value.vehicles[0].id
    activeAccountId.value = 'USR-ORG'
    guideActive.value = false
    guideIndex.value = 0
    pendingSensitive.value = null
  }

  return {
    dataset, selectedVehicleId, selectedVehicle, openAlerts, activeMissions, averageHealth, activeAccountId, activeAccount, role, visibleVehicles,
    guideActive, guideIndex, pendingSensitive, selectVehicle, selectAccount, advanceAlert, advanceMaintenance, publishModel, rollbackModel, saveSettings, loadAlgorithmSample, submitHealthReport, recordReport, amendReport, startGuide, nextGuide, resetDemo,
  }
})
