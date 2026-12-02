<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRouter } from 'vue-router'

import { buildOverviewStats } from '../domain/overview'
import { useDemoStore } from '../stores/demo'

const store = useDemoStore()
const router = useRouter()

function beginGuide() {
  router.push(store.startGuide())
}
const stats = computed(() => buildOverviewStats(store.dataset))
const flowSteps = computed(() => stats.value.pipeline)
const recentAlerts = computed(() => store.openAlerts.slice(0, 4))
const signedChange = computed(() => `${stats.value.averageChange >= 0 ? '+' : ''}${stats.value.averageChange}`)
</script>

<template>
  <section class="page dashboard-page">
    <div class="page-heading">
      <div><span class="eyebrow">综合态势 / OPERATION OVERVIEW</span><h1>装备健康态势总览</h1><p>统一汇聚状态数据，驱动健康评估、风险预警与维修保障闭环。</p></div>
      <div class="heading-actions"><button class="primary-button" type="button" @click="beginGuide">进入完整演示</button><RouterLink class="secondary-button" to="/report">查看健康分析报告</RouterLink><RouterLink class="secondary-button" to="/equipment">进入装备档案 <span>→</span></RouterLink></div>
    </div>

    <div class="metric-grid">
      <article class="metric-card"><span>纳管装备</span><strong>{{ stats.vehicleCount }}</strong><small>{{ stats.typeCount }} 类装甲平台</small></article>
      <article class="metric-card"><span>平均健康度</span><strong>{{ stats.averageHealth }}<em>分</em></strong><small>较上周期 {{ signedChange }}</small></article>
      <article class="metric-card"><span>风险装备</span><strong>{{ stats.riskCount }}</strong><small>C / D 级需关注</small></article>
      <article class="metric-card"><span>待处置预警</span><strong>{{ stats.openAlertCount }}</strong><small>按风险优先排序</small></article>
      <article class="metric-card"><span>遥测数据</span><strong>{{ stats.telemetryCount.toLocaleString('zh-CN') }}</strong><small>可回放时序点</small></article>
    </div>

    <div class="dashboard-grid">
      <article class="panel health-panel">
        <header><div><span class="panel-kicker">装备健康评估</span><h2>整体健康分布</h2></div><span class="live-chip"><span class="status-dot"></span>分析完成</span></header>
        <div class="health-visual">
          <div class="health-ring" :style="{ '--score': `${stats.averageHealth * 3.6}deg` }"><span><strong>{{ stats.averageHealth }}</strong><small>综合健康度</small></span></div>
          <div class="level-list">
            <div v-for="level in ['A', 'B', 'C', 'D']" :key="level"><span :class="`level level-${level.toLowerCase()}`">{{ level }}</span><strong>{{ store.dataset.vehicles.filter((item) => item.healthLevel === level).length }} 台</strong><i><b :style="{ width: `${store.dataset.vehicles.filter((item) => item.healthLevel === level).length * 5}%` }"></b></i></div>
          </div>
        </div>
        <footer><span>模型版本 {{ stats.modelLabel }}</span><span>置信度 {{ Math.round(stats.confidence * 100) }}%</span><RouterLink to="/assessment">查看解释 →</RouterLink></footer>
      </article>

      <article class="panel alert-panel">
        <header><div><span class="panel-kicker">风险优先</span><h2>最新预警</h2></div><RouterLink to="/alerts">全部预警</RouterLink></header>
        <div class="alert-list">
          <RouterLink v-for="alert in recentAlerts" :key="alert.id" class="alert-row" to="/alerts">
            <span :class="`alert-level alert-${alert.level}`">{{ alert.level }}</span>
            <div><strong>{{ alert.title }}</strong><small>{{ alert.vehicleId }} · {{ alert.status }}</small></div>
            <span class="row-arrow">›</span>
          </RouterLink>
        </div>
      </article>
    </div>

    <article class="panel pipeline-panel">
      <header><div><span class="panel-kicker">端到端业务闭环</span><h2>装备保障业务主线</h2></div><span class="live-chip"><span class="status-dot"></span>数据链路正常</span></header>
      <div class="pipeline">
        <div v-for="(item, index) in flowSteps" :key="item[0]" class="pipeline-step">
          <span>{{ item[0] }}</span><strong>{{ item[1] }}</strong><small>{{ item[2] }}</small><i v-if="index < flowSteps.length - 1">→</i>
        </div>
      </div>
    </article>
  </section>
</template>
