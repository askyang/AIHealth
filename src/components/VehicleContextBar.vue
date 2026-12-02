<script setup lang="ts">
import { computed } from 'vue'

import { buildAiDecisionChain } from '../domain/aiAnalysis'
import { useDemoStore } from '../stores/demo'

const store = useDemoStore()
const chain = computed(() => buildAiDecisionChain(store.dataset, store.selectedVehicleId))
</script>

<template>
  <div class="vehicle-context panel">
    <label>分析装备<select v-model="store.selectedVehicleId"><option v-for="vehicle in store.visibleVehicles" :key="vehicle.id" :value="vehicle.id">{{ vehicle.name }} · {{ vehicle.code }}</option></select></label>
    <div><span>任务单位<strong>{{ chain.vehicle.unitName }}</strong></span><span>当前状态<strong>{{ chain.vehicle.status }}</strong></span><span>演示场景<strong>{{ chain.vehicle.scenarioId }}</strong></span><span>数据批次<strong>{{ chain.assessment?.dataBatchId }}</strong></span><span class="system-badge">分析结果</span></div>
  </div>
</template>
