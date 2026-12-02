<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

import VehicleContextBar from '../components/VehicleContextBar.vue'
import { buildAiDecisionChain } from '../domain/aiAnalysis'
import { buildRemainingLifeSeries, toSvgGeometry } from '../domain/chartSeries'
import { useDemoStore } from '../stores/demo'

const store = useDemoStore()
const chain = computed(() => buildAiDecisionChain(store.dataset, store.selectedVehicleId))
const urgent = computed(() => [...chain.value.predictions].sort((a, b) => Number(b.applicable) - Number(a.applicable) || a.remainingHours - b.remainingHours)[0])
const currentMode = computed(() => store.dataset.dataBatches.findLast((item) => item.vehicleId === store.selectedVehicleId)?.operatingMode ?? '未知')
const chartGeometry = computed(() => toSvgGeometry(buildRemainingLifeSeries({
  ...(urgent.value ?? { remainingHours: 100, lowerBound: 80, upperBound: 130, componentName: '关键部件' }),
  vehicleId: store.selectedVehicleId,
  operatingMode: currentMode.value,
})))
</script>

<template>
  <section class="page">
    <div class="page-heading compact"><div><span class="eyebrow">业务主线 06 / 寿命预测</span><h1>剩余使用寿命预测</h1><p>基于部件退化轨迹输出剩余小时数与可信区间，为任务和维修计划提供依据。暂停时报告只写原因，不写剩余小时。<RouterLink to="/report">查看健康分析报告</RouterLink></p></div><RouterLink class="primary-button" to="/alerts">下一步：分级预警 →</RouterLink></div>
    <VehicleContextBar />

    <div class="prediction-overview">
      <article class="panel prediction-focus"><span class="panel-kicker">最优先关注部件</span><span class="mock-chip">模拟</span><h2>{{ urgent?.componentName }}</h2><div v-if="urgent?.applicable"><strong>{{ urgent.remainingHours }}</strong><span>摩托小时<br>预计剩余寿命</span></div><div v-else><strong>暂停</strong><span>不输出寿命</span></div><p v-if="urgent?.applicable">区间 {{ urgent.lowerBound }}–{{ urgent.upperBound }} 摩托小时，由轨迹离散程度计算。</p><p v-else>{{ urgent?.pauseReason }}</p></article>
      <article class="panel rul-chart"><header><div><span class="panel-kicker">退化趋势</span><h2>健康指标预测轨迹</h2></div><span class="system-badge">趋势计算</span></header><div class="rul-plot"><span class="threshold-label">失效阈值</span><i class="failure-threshold"></i><svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-label="剩余寿命预测曲线"><path :d="chartGeometry.linePath" /><path class="confidence-band" :d="chartGeometry.bandPath" /><circle v-for="point in chartGeometry.points.filter((_, index) => index % 4 === 0)" :key="point.x" :cx="point.x" :cy="point.y" r=".7" /></svg><div><span>当前</span><span>{{ urgent?.remainingHours }} 小时</span></div></div></article>
    </div>
    <article class="panel prediction-list"><header><div><span class="panel-kicker">部件级预测</span><h2>寿命风险清单</h2></div><span>区间已按当前工况校正</span></header><div><article v-for="item in chain.predictions" :key="item.id"><span class="prediction-part">{{ item.componentName.slice(0, 1) }}</span><div><strong>{{ item.componentName }}</strong><small>{{ item.id }} · {{ item.applicable ? `区间 ${item.lowerBound}–${item.upperBound}h` : item.pauseReason }}</small></div><b>{{ item.applicable ? item.remainingHours : '暂停' }}<em v-if="item.applicable">h</em></b><i><span :style="{ width: `${Math.min(100, item.remainingHours / 3)}%` }"></span></i></article></div></article>
  </section>
</template>
