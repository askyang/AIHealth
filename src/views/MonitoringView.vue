<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import { RouterLink } from 'vue-router'

import TrendChart from '../components/TrendChart.vue'
import VehicleTopology from '../components/VehicleTopology.vue'
import { buildEngineTwinState } from '../domain/engineTwin'
import { buildMonitoringBrief, buildSystemTopology, buildVehicleMonitoringSnapshot, metricWatchLine } from '../domain/monitoring'
import { useDemoStore } from '../stores/demo'

const store = useDemoStore()
const Engine3DViewer = defineAsyncComponent(() => import('../components/Engine3DViewer.vue'))
const snapshot = computed(() => buildVehicleMonitoringSnapshot(store.dataset, store.selectedVehicleId))
const engineState = computed(() => buildEngineTwinState(snapshot.value))
const systems = computed(() => buildSystemTopology(snapshot.value))
const brief = computed(() => buildMonitoringBrief(systems.value))
const watchThreshold = computed(() => metricWatchLine('振动烈度', snapshot.value.currentMode) ?? 0)
</script>

<template>
  <section class="page">
    <div class="page-heading compact"><div><span class="eyebrow">业务主线 03 / 状态监测</span><h1>装备状态监测</h1><p>按工况展示实时状态、关键参数与历史趋势，为健康评估提供统一输入。<RouterLink to="/report">查看健康分析报告</RouterLink></p></div><RouterLink class="primary-button" to="/assessment">下一步：健康评估 <span>→</span></RouterLink></div>

    <div class="monitor-toolbar panel"><label>当前装备<select v-model="store.selectedVehicleId"><option v-for="vehicle in store.visibleVehicles" :key="vehicle.id" :value="vehicle.id">{{ vehicle.name }} · {{ vehicle.code }}</option></select></label><div><span>当前工况<strong>{{ snapshot.currentMode }}</strong></span><span>数据质量<strong>{{ snapshot.dataQuality }}</strong></span><span>监测点数<strong>{{ snapshot.telemetry.length }}</strong></span><span class="live-chip"><span class="status-dot"></span>本地数据流正常</span></div></div>

    <div class="monitor-grid">
      <VehicleTopology :vehicle-name="snapshot.vehicle.name" :vehicle-code="snapshot.vehicle.code" :systems="systems" />

      <div class="monitor-side">
        <article class="panel metric-panel"><header><div><span class="panel-kicker">关键参数</span><h2>最新监测值</h2></div><span class="mock-chip">实时回放</span></header><div class="metric-list"><div v-for="metric in snapshot.latestMetrics" :key="metric.metric"><span :class="`metric-status status-${metric.status}`"></span><div><strong>{{ metric.metric }}</strong><small>{{ metric.status }} · 较前值 {{ metric.change >= 0 ? '+' : '' }}{{ metric.change }}</small></div><b>{{ metric.value }}<em>{{ metric.unit }}</em></b></div></div></article>
        <article class="panel quick-ai"><span class="brand-mark">诊</span><div><span class="panel-kicker">状态预分析</span><h2>{{ brief.title }}</h2><p>{{ brief.detail }}</p></div><RouterLink to="/assessment">查看 →</RouterLink></article>
      </div>
    </div>

    <Engine3DViewer :state="engineState" />

    <article class="panel trend-panel"><header><div><span class="panel-kicker">历史趋势</span><h2>负重轮轴承振动烈度</h2></div><div class="trend-meta"><span>当前工况：{{ snapshot.currentMode }}</span><span>关注阈值：{{ watchThreshold }} mm/s</span></div></header><TrendChart :points="snapshot.trend" :threshold="watchThreshold" /></article>
  </section>
</template>
