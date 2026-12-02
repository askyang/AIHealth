<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import { RouterLink } from 'vue-router'

import TrustNotice from '../components/TrustNotice.vue'
import VehicleContextBar from '../components/VehicleContextBar.vue'
import { buildAiDecisionChain } from '../domain/aiAnalysis'
import { useDemoStore } from '../stores/demo'

const store = useDemoStore()
const Vehicle3DViewer = defineAsyncComponent(() => import('../components/Vehicle3DViewer.vue'))
const chain = computed(() => buildAiDecisionChain(store.dataset, store.selectedVehicleId))
const score = computed(() => chain.value.assessment?.score ?? chain.value.vehicle.healthScore)
</script>

<template>
  <section class="page">
    <div class="page-heading compact"><div><span class="eyebrow">业务主线 04 / 健康评估</span><h1>装备健康状况评估</h1><p>融合监测数据、工况基线和历史趋势，输出整车与分系统健康度及解释证据。报告中的健康评分与本页最新评估相同。<RouterLink to="/report">查看健康分析报告</RouterLink></p></div><RouterLink class="primary-button" to="/diagnosis">下一步：故障诊断 →</RouterLink></div>
    <VehicleContextBar />
    <TrustNotice />
    <Vehicle3DViewer :chain="chain" />

    <div class="ai-stage-grid">
      <article class="panel assessment-hero"><header><div><span class="panel-kicker">整车综合评估</span><h2>{{ chain.vehicle.name }}</h2></div><span class="mock-chip">模拟 · {{ chain.modelRun?.modelVersion }}</span></header><div class="assessment-main"><div class="health-ring large" :style="{ '--score': `${score * 3.6}deg` }"><span><strong>{{ score }}</strong><small>健康评分</small></span></div><div><span :class="`level level-${chain.assessment?.level.toLowerCase()}`">{{ chain.assessment?.level }}</span><h2>{{ chain.conclusion }}</h2><p>模型置信度 {{ Math.round((chain.assessment?.confidence ?? 0) * 100) }}%，结果已结合数据质量进行校正。</p><div class="confidence-line"><i :style="{ width: `${(chain.assessment?.confidence ?? 0) * 100}%` }"></i></div></div></div></article>
      <article class="panel evidence-panel"><header><div><span class="panel-kicker">评估依据</span><h2>主要判断证据</h2></div><span class="system-badge">分析完成</span></header><ol><li v-for="item in chain.evidence" :key="item">{{ item }}</li></ol><footer><span>模型：{{ chain.modelRun?.modelName }}</span><span>运行编号：{{ chain.modelRun?.id }}</span></footer></article>
    </div>

    <article class="panel system-score-panel"><header><div><span class="panel-kicker">三级健康度融合</span><h2>分系统健康评估</h2></div><span>贡献度越高，越需要优先关注</span></header><div class="system-score-grid"><div v-for="item in chain.systemScores" :key="item.name"><div class="score-top"><strong>{{ item.name }}</strong><span :class="`risk-${item.status}`">{{ item.status }}</span></div><b>{{ item.score }}</b><small>风险贡献度 {{ item.contribution }}%</small><i><em :style="{ width: `${item.score}%` }"></em></i></div></div></article>
  </section>
</template>
