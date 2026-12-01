import { computed, shallowRef } from 'vue'
import { defineStore } from 'pinia'

import { generateDemoDataset } from '../data/generateDemoDataset'
import { advanceAlertWorkflow } from '../domain/aiAnalysis'
import { advanceMaintenanceWorkflow } from '../domain/maintenance'
import { publishModelVersion, rollbackModelVersion } from '../domain/knowledgeModels'

export const useDemoStore = defineStore('demo', () => {
  const dataset = shallowRef(generateDemoDataset())
  const selectedVehicleId = shallowRef(dataset.value.vehicles[0].id)

  const selectedVehicle = computed(() =>
    dataset.value.vehicles.find((vehicle) => vehicle.id === selectedVehicleId.value),
  )
  const openAlerts = computed(() => dataset.value.alerts.filter((alert) => alert.status !== '已关闭'))
  const activeMissions = computed(() => dataset.value.missions.filter((mission) => mission.status === '进行中'))
  const averageHealth = computed(() => {
    const total = dataset.value.vehicles.reduce((sum, vehicle) => sum + vehicle.healthScore, 0)
    return Math.round((total / dataset.value.vehicles.length) * 10) / 10
  })

  function selectVehicle(vehicleId: string) {
    selectedVehicleId.value = vehicleId
  }

  function advanceAlert(alertId: string) {
    dataset.value = advanceAlertWorkflow(dataset.value, alertId)
  }

  function advanceMaintenance(workOrderId: string) {
    dataset.value = advanceMaintenanceWorkflow(dataset.value, workOrderId)
  }

  function publishModel(modelId: string) {
    dataset.value = publishModelVersion(dataset.value, modelId)
  }

  function rollbackModel(modelId: string) {
    dataset.value = rollbackModelVersion(dataset.value, modelId)
  }

  return { dataset, selectedVehicleId, selectedVehicle, openAlerts, activeMissions, averageHealth, selectVehicle, advanceAlert, advanceMaintenance, publishModel, rollbackModel }
})
