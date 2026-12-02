<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { buildHealthReport } from '../domain/healthReport'
import { buildDataQualitySummary } from '../domain/monitoring'
import { useDemoStore } from '../stores/demo'

const store = useDemoStore()
const summary = computed(() => buildDataQualitySummary(store.dataset.dataBatches))
const modeFilter = ref('全部')
const modes = ['全部', '起动', '怠速', '行进', '负荷', '停机']
const visibleBatches = computed(() => store.dataset.dataBatches.filter((batch) => modeFilter.value === '全部' || batch.operatingMode === modeFilter.value).slice(0, 12))
const manualRecords = computed(() => store.dataset.ingestionRecords.filter((item) => item.sourceType === '人工多模态'))
const scheduledRecords = computed(() => store.dataset.ingestionRecords.filter((item) => item.sourceType === '周期同步'))
const reportGaps = computed(() => buildHealthReport(store.dataset, store.selectedVehicle?.id ?? store.dataset.vehicles[0].id).gaps.join('；'))
const sourceCards = computed(() => [
  ['人工多模态上报', '记录 / 照片 / 异响声音', manualRecords.value.length, '人工诊断意见'],
  ['车载数据批量同步', '总线 / 传感器 / 故障码', scheduledRecords.value.length, '每 1 小时'],
  ['标准化遥测数据', '离线批次处理', store.dataset.telemetry.length, '非实时接入'],
  ['维修确认样本', '人工审核后进入知识库', store.dataset.trainingSamples.length, '持续积累'],
])
</script>

<template>
  <section class="page">
    <div class="page-heading compact"><div><span class="eyebrow">业务主线 02 / 数据接入与治理</span><h1>多源数据治理中心</h1><p>统一追踪数据来源、质量、工况和分析使用状态。</p></div><RouterLink class="primary-button" to="/monitoring">下一步：状态监测 <span>→</span></RouterLink></div>

    <div class="metric-grid four-columns">
      <article class="metric-card"><span>离线数据批次</span><strong>{{ summary.total }}</strong><small>全部完成统一编码</small></article>
      <article class="metric-card"><span>遥测数据点</span><strong>{{ store.dataset.telemetry.length.toLocaleString('zh-CN') }}</strong><small>关联 {{ store.dataset.vehicles.length }} 台装备</small></article>
      <article class="metric-card"><span>平均质量分</span><strong>{{ summary.averageScore }}</strong><small>质量规则自动检查</small></article>
      <article class="metric-card"><span>需关注批次</span><strong>{{ summary.attention }}</strong><small>缺失、漂移或异常值</small></article>
    </div>

    <div class="notice-strip"><strong>接入边界</strong><span>系统不假设与装备实时连接：老旧车型由人员携带文字、照片和异响录音上报；支持数字接口的车型按小时批量同步。报告只引用台账里已有的值，缺口不写成 0。</span></div>
    <div class="notice-strip"><strong>当前装备数据缺口</strong><span>{{ reportGaps }}</span><RouterLink to="/report">查看健康分析报告</RouterLink></div>
    <div class="source-grid">
      <article v-for="source in sourceCards" :key="source[0]" class="source-card panel"><span class="source-icon">{{ source[0].slice(0, 1) }}</span><div><strong>{{ source[0] }}</strong><small>{{ source[1] }}</small></div><div class="source-count"><strong>{{ source[2] }}</strong><small>{{ source[3] }}</small></div></article>
    </div>

    <div class="governance-grid">
      <article class="panel quality-panel"><header><div><span class="panel-kicker">数据质量</span><h2>质量等级分布</h2></div><span class="live-chip"><span class="status-dot"></span>规则运行正常</span></header><div class="quality-content"><div class="quality-score"><strong>{{ summary.averageScore }}</strong><span>综合质量分</span></div><div class="quality-bars"><div><span>优秀 ≥ 95</span><i><b :style="{ width: `${summary.excellent / summary.total * 100}%` }"></b></i><strong>{{ summary.excellent }}</strong></div><div><span>良好 85—94</span><i><b :style="{ width: `${summary.good / summary.total * 100}%` }"></b></i><strong>{{ summary.good }}</strong></div><div><span>需关注 ＜ 85</span><i><b class="warning-bar" :style="{ width: `${summary.attention / summary.total * 100}%` }"></b></i><strong>{{ summary.attention }}</strong></div></div></div></article>
      <article class="panel flow-panel"><header><div><span class="panel-kicker">治理流水线</span><h2>批次处理状态</h2></div></header><div class="mini-flow"><span>原始接入<small>{{ store.dataset.telemetry.length.toLocaleString('zh-CN') }} 点</small></span><i>→</i><span>时间对齐<small>{{ summary.total }} 批</small></span><i>→</i><span>质量标记<small>{{ summary.attention }} 项关注</small></span><i>→</i><span>工况切分<small>{{ modes.length - 1 }} 类工况</small></span><i>→</i><span>分析就绪<small>{{ summary.total }} 批</small></span></div></article>
    </div>

    <article class="panel batch-panel"><header><div><span class="panel-kicker">最近数据批次</span><h2>数据资产目录</h2></div><div class="filter-tabs"><button v-for="mode in modes" :key="mode" type="button" :class="{ active: modeFilter === mode }" @click="modeFilter = mode">{{ mode }}</button></div></header><table class="vehicle-table"><thead><tr><th>批次编号</th><th>装备</th><th>任务</th><th>识别工况</th><th>质量评分</th><th>使用状态</th></tr></thead><tbody><tr v-for="batch in visibleBatches" :key="batch.id"><td><strong>{{ batch.id }}</strong></td><td>{{ batch.vehicleId }}</td><td>{{ batch.missionId }}</td><td><span class="state-chip">{{ batch.operatingMode }}</span></td><td><strong>{{ batch.qualityScore }}</strong></td><td><span class="ai-ready">已就绪</span></td></tr></tbody></table></article>
  </section>
</template>
