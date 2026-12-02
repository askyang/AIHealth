<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'

import VehicleContextBar from '../components/VehicleContextBar.vue'
import { buildAiDecisionChain } from '../domain/aiAnalysis'
import { useDemoStore } from '../stores/demo'

const store = useDemoStore()
const chain = computed(() => buildAiDecisionChain(store.dataset, store.selectedVehicleId))
const counts = computed(() => ['提示', '注意', '警告', '紧急'].map((level) => ({ level, count: chain.value.alerts.filter((item) => item.level === level).length })))
const orderFor = (alertId: string) => chain.value.workOrders.find((item) => item.alertId === alertId)
const conclusions = ref<Record<string, string>>({})
const actionLabel = (alert: { id: string; status: string; level: string }) => {
  if (alert.status === '已关闭') return '已闭环'
  if (alert.status === '待确认') return '确认并派发'
  if (store.pendingSensitive === `alert:${alert.id}`) return '再次确认关闭'
  return '提交结论并关闭'
}
</script>

<template>
  <section class="page">
    <div class="page-heading compact"><div><span class="eyebrow">业务主线 07 / 预警处置</span><h1>故障预警中心</h1><p>综合健康度、诊断置信度和寿命风险形成分级预警，并同步关联维修工单。未关闭预警会写入报告依据。<RouterLink to="/report">查看健康分析报告</RouterLink></p></div><RouterLink class="primary-button" to="/maintenance">下一步：维修保障 →</RouterLink></div>
    <VehicleContextBar />

    <div class="alert-stat-grid"><article v-for="item in counts" :key="item.level" class="panel"><span :class="`alert-level alert-${item.level}`">{{ item.level }}</span><strong>{{ item.count }}</strong><small>当前装备预警</small></article></div>
    <article class="panel alert-workbench"><header><div><span class="panel-kicker">预警处置队列</span><h2>分析结果与工单联动</h2></div><span class="live-chip"><span class="status-dot"></span>业务闭环正常</span></header><div class="alert-table-head"><span>等级 / 预警</span><span>判定依据</span><span>处置状态</span><span>关联工单</span><span>操作</span></div><div v-for="alert in chain.alerts" :key="alert.id" class="alert-work-row"><div><span :class="`alert-level alert-${alert.level}`">{{ alert.level }}</span><span><strong>{{ alert.title }}</strong><small>{{ alert.id }}</small></span></div><span>{{ alert.triggerEvidence }}；剩余 {{ alert.remainingMotoHours }} 摩托小时 / {{ alert.remainingMissions }} 个任务。{{ alert.leadTimeNote }}</span><span><b :class="`workflow-status workflow-${alert.status}`">{{ alert.status }}</b><input v-if="alert.status === '处置中'" v-model="conclusions[alert.id]" aria-label="关闭结论" placeholder="填写人工结论"></span><span><strong>{{ orderFor(alert.id)?.id ?? '未建单' }}</strong><small>{{ orderFor(alert.id)?.status ?? '确认后生成工单' }}</small></span><button type="button" :disabled="alert.status === '已关闭' || (alert.status === '处置中' && !conclusions[alert.id]?.trim())" @click="store.advanceAlert(alert.id, conclusions[alert.id])">{{ actionLabel(alert) }}</button></div></article>
    <div class="closure-note"><strong>闭环规则</strong><span>确认后才生成待派发工单。关闭预警需要人工结论，或等关联工单完成；紧急预警需要再次确认。参照 30 摩托小时或 3 个任务周期只用于查看提前量，不能作为表8验收结论。</span></div>
  </section>
</template>
