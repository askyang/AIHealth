<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

import VehicleContextBar from '../components/VehicleContextBar.vue'
import { buildAiDecisionChain } from '../domain/aiAnalysis'
import { useDemoStore } from '../stores/demo'

const store = useDemoStore()
const chain = computed(() => buildAiDecisionChain(store.dataset, store.selectedVehicleId))
const counts = computed(() => ['提示', '注意', '警告', '紧急'].map((level) => ({ level, count: chain.value.alerts.filter((item) => item.level === level).length })))
const orderFor = (alertId: string) => chain.value.workOrders.find((item) => item.alertId === alertId)
const actionLabel = (status: string) => status === '待确认' ? '确认并派发' : status === '处置中' ? '完成处置' : '已闭环'
</script>

<template>
  <section class="page">
    <div class="page-heading compact"><div><span class="eyebrow">业务主线 07 / 预警处置</span><h1>故障预警中心</h1><p>综合健康度、诊断置信度和寿命风险形成分级预警，并同步关联维修工单。</p></div><RouterLink class="primary-button" to="/maintenance">下一步：维修保障 →</RouterLink></div>
    <VehicleContextBar />

    <div class="alert-stat-grid"><article v-for="item in counts" :key="item.level" class="panel"><span :class="`alert-level alert-${item.level}`">{{ item.level }}</span><strong>{{ item.count }}</strong><small>当前装备预警</small></article></div>
    <article class="panel alert-workbench"><header><div><span class="panel-kicker">预警处置队列</span><h2>分析结果与工单联动</h2></div><span class="live-chip"><span class="status-dot"></span>业务闭环正常</span></header><div class="alert-table-head"><span>等级 / 预警</span><span>判定依据</span><span>处置状态</span><span>关联工单</span><span>操作</span></div><div v-for="alert in chain.alerts" :key="alert.id" class="alert-work-row"><div><span :class="`alert-level alert-${alert.level}`">{{ alert.level }}</span><span><strong>{{ alert.title }}</strong><small>{{ alert.id }}</small></span></div><span>{{ chain.diagnoses[0]?.conclusion }}；寿命 {{ chain.predictions[0]?.remainingHours }}h</span><span><b :class="`workflow-status workflow-${alert.status}`">{{ alert.status }}</b></span><span><strong>{{ orderFor(alert.id)?.id }}</strong><small>{{ orderFor(alert.id)?.status }}</small></span><button type="button" :disabled="alert.status === '已关闭'" @click="store.advanceAlert(alert.id)">{{ actionLabel(alert.status) }}</button></div></article>
    <div class="closure-note"><strong>闭环规则</strong><span>待确认 → 处置中时同步派发工单；完成处置后，预警关闭且关联工单标记完成。</span></div>
  </section>
</template>
