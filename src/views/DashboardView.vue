<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

import { useDemoStore } from '../stores/demo'

const store = useDemoStore()
const degradedVehicles = computed(() => store.dataset.vehicles.filter((vehicle) => vehicle.healthLevel === 'C' || vehicle.healthLevel === 'D'))
const recentAlerts = computed(() => store.openAlerts.slice(0, 4))
const pipeline = [
  ['01', '数据汇聚', '200 批次已治理'],
  ['02', '健康评估', '200 次分析任务'],
  ['03', '故障诊断', '100 条诊断记录'],
  ['04', '寿命预测', '80 个关键部件'],
  ['05', '预警处置', '100 条闭环记录'],
  ['06', '维修反馈', '100 张维修工单'],
]
</script>

<template>
  <section class="page dashboard-page">
    <div class="page-heading">
      <div><span class="eyebrow">综合态势 / OPERATION OVERVIEW</span><h1>装备健康态势总览</h1><p>统一汇聚状态数据，驱动健康评估、风险预警与维修保障闭环。</p></div>
      <RouterLink class="primary-button" to="/equipment">进入装备档案 <span>→</span></RouterLink>
    </div>

    <div class="metric-grid">
      <article class="metric-card"><span>纳管装备</span><strong>{{ store.dataset.vehicles.length }}</strong><small>4 类装甲平台</small></article>
      <article class="metric-card"><span>平均健康度</span><strong>{{ store.averageHealth }}<em>分</em></strong><small>较上周期 +1.8</small></article>
      <article class="metric-card"><span>风险装备</span><strong>{{ degradedVehicles.length }}</strong><small>C / D 级需关注</small></article>
      <article class="metric-card"><span>待处置预警</span><strong>{{ store.openAlerts.length }}</strong><small>按风险优先排序</small></article>
      <article class="metric-card"><span>遥测数据</span><strong>5<em>万+</em></strong><small>可回放时序点</small></article>
    </div>

    <div class="dashboard-grid">
      <article class="panel health-panel">
        <header><div><span class="panel-kicker">装备健康评估</span><h2>整体健康分布</h2></div><span class="live-chip"><span class="status-dot"></span>分析完成</span></header>
        <div class="health-visual">
          <div class="health-ring" :style="{ '--score': `${store.averageHealth * 3.6}deg` }"><span><strong>{{ store.averageHealth }}</strong><small>综合健康度</small></span></div>
          <div class="level-list">
            <div v-for="level in ['A', 'B', 'C', 'D']" :key="level"><span :class="`level level-${level.toLowerCase()}`">{{ level }}</span><strong>{{ store.dataset.vehicles.filter((item) => item.healthLevel === level).length }} 台</strong><i><b :style="{ width: `${store.dataset.vehicles.filter((item) => item.healthLevel === level).length * 5}%` }"></b></i></div>
          </div>
        </div>
        <footer><span>模型版本 HI-3.2.6</span><span>置信度 92%</span><RouterLink to="/assessment">查看解释 →</RouterLink></footer>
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
        <div v-for="(item, index) in pipeline" :key="item[0]" class="pipeline-step">
          <span>{{ item[0] }}</span><strong>{{ item[1] }}</strong><small>{{ item[2] }}</small><i v-if="index < pipeline.length - 1">→</i>
        </div>
      </div>
    </article>
  </section>
</template>
