<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { useDemoStore } from '../stores/demo'

const store = useDemoStore()
const search = ref('')
const filteredVehicles = computed(() => {
  const keyword = search.value.trim().toLowerCase()
  const vehicles = store.visibleVehicles
  if (!keyword) return vehicles
  return vehicles.filter((vehicle) => `${vehicle.name}${vehicle.code}${vehicle.unitName}${vehicle.location}`.toLowerCase().includes(keyword))
})
</script>

<template>
  <section class="page">
    <div class="page-heading compact">
      <div><span class="eyebrow">业务主线 01 / 装备建档</span><h1>装备基础档案</h1><p>统一管理装备基础信息、监测状态、分析结论、预警和维修记录。</p></div>
      <RouterLink class="primary-button" to="/data">下一步：数据治理 <span>→</span></RouterLink>
    </div>

    <div class="toolbar"><label><span>⌕</span><input v-model="search" type="search" placeholder="搜索装备编号、名称或单位" /></label><span>共 {{ filteredVehicles.length }} 台装备</span></div>

    <div class="equipment-layout">
      <div class="vehicle-table-wrap panel">
        <table class="vehicle-table">
          <thead><tr><th>装备</th><th>车型</th><th>单位</th><th>位置</th><th>状态</th><th>健康度</th><th>报告</th></tr></thead>
          <tbody>
            <tr v-for="vehicle in filteredVehicles" :key="vehicle.id" :class="{ selected: store.selectedVehicleId === vehicle.id }" @click="store.selectVehicle(vehicle.id)">
              <td><strong>{{ vehicle.name }}</strong><small>{{ vehicle.code }}</small></td>
              <td>{{ vehicle.categoryLabel }}</td><td>{{ vehicle.unitName }}</td><td>{{ vehicle.location }}</td>
              <td><span class="state-chip">{{ vehicle.status }}</span></td>
              <td><span :class="`level level-${vehicle.healthLevel.toLowerCase()}`">{{ vehicle.healthLevel }}</span><strong>{{ vehicle.healthScore }}</strong></td>
              <td><RouterLink to="/report" @click="store.selectVehicle(vehicle.id)">报告</RouterLink></td>
            </tr>
          </tbody>
        </table>
      </div>

      <aside v-if="store.selectedVehicle" class="vehicle-detail panel">
        <span class="panel-kicker">当前装备</span><h2>{{ store.selectedVehicle.name }}</h2><p>{{ store.selectedVehicle.code }}</p>
        <div class="detail-score"><span :class="`level level-${store.selectedVehicle.healthLevel.toLowerCase()}`">{{ store.selectedVehicle.healthLevel }}</span><strong>{{ store.selectedVehicle.healthScore }}</strong><small>当前健康度</small></div>
        <dl><div><dt>装备类别</dt><dd>{{ store.selectedVehicle.categoryLabel }}</dd></div><div><dt>位置</dt><dd>{{ store.selectedVehicle.location }}</dd></div><div><dt>任务环境</dt><dd>{{ store.selectedVehicle.taskEnvironment }}</dd></div><div><dt>所属单位</dt><dd>{{ store.selectedVehicle.unitName }}</dd></div><div><dt>运行状态</dt><dd>{{ store.selectedVehicle.status }}</dd></div><div><dt>关联数据</dt><dd>{{ store.dataset.dataBatches.filter((item) => item.vehicleId === store.selectedVehicle?.id).length }} 批</dd></div></dl>
        <RouterLink class="secondary-button" to="/report">查看健康分析报告 →</RouterLink>
      </aside>
    </div>
  </section>
</template>
