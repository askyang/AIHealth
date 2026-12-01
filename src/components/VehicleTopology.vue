<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'

import type { SystemTopologyNode } from '../domain/monitoring'

const props = defineProps<{ vehicleName: string; vehicleCode: string; systems: SystemTopologyNode[] }>()
const selectedId = ref(props.systems[0]?.id ?? '')
const selected = computed(() => props.systems.find((item) => item.id === selectedId.value) ?? props.systems[0])
watch(() => props.vehicleCode, () => { selectedId.value = props.systems[0]?.id ?? '' })
</script>

<template>
  <article class="panel topology-panel detailed-topology">
    <header><div><span class="panel-kicker">整车系统状态拓扑</span><h2>{{ vehicleName }} <small>{{ vehicleCode }}</small></h2></div><div class="topology-legend"><span><i class="normal"></i>正常</span><span><i class="attention"></i>关注</span><span><i class="fault"></i>异常</span></div></header>
    <div class="topology-workspace">
      <div class="topology-map">
        <div class="vehicle-blueprint" aria-label="装甲车辆系统拓扑示意">
          <div class="blueprint-turret"></div><div class="blueprint-barrel"></div><div class="blueprint-hull"><span>{{ vehicleCode }}</span></div>
          <div class="blueprint-track track-left"><i v-for="index in 6" :key="index"></i></div>
          <div class="blueprint-track track-right"><i v-for="index in 6" :key="index"></i></div>
          <div class="blueprint-center"><b>{{ Math.round(systems.reduce((sum, item) => sum + item.score, 0) / systems.length) }}</b><small>整车健康度</small></div>
        </div>
        <button v-for="(system, index) in systems" :key="system.id" type="button" :class="['topology-node-card', `topology-node-${index + 1}`, `node-status-${system.status}`, { active: selected?.id === system.id }]" @click="selectedId = system.id">
          <span>{{ system.code }}</span><strong>{{ system.name }}</strong><b>{{ system.score }}</b><small>{{ system.summary }}</small>
        </button>
      </div>
      <aside v-if="selected" class="topology-detail">
        <div class="topology-detail-title"><div><span>{{ selected.code }}</span><h3>{{ selected.name }}</h3></div><strong :class="`text-${selected.status}`">{{ selected.status }}</strong></div>
        <p>{{ selected.summary }}当前共关联 {{ selected.sensors.length }} 个关键监测参数。</p>
        <div class="topology-sensors"><div v-for="sensor in selected.sensors" :key="sensor.name"><i :class="`status-${sensor.status}`"></i><span>{{ sensor.name }}</span><strong>{{ sensor.value }}</strong><small>{{ sensor.status }}</small></div></div>
        <div class="topology-actions"><RouterLink to="/assessment">查看健康评估</RouterLink><RouterLink to="/diagnosis">查看诊断记录</RouterLink></div>
      </aside>
    </div>
  </article>
</template>
