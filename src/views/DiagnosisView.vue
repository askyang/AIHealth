<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'

import TrustNotice from '../components/TrustNotice.vue'
import VehicleContextBar from '../components/VehicleContextBar.vue'
import { buildAiDecisionChain } from '../domain/aiAnalysis'
import { classifyDiagnosis } from '../domain/diagnosisRules'
import { useDemoStore } from '../stores/demo'

const store = useDemoStore()
const chain = computed(() => buildAiDecisionChain(store.dataset, store.selectedVehicleId))
const selectedId = ref('')
const selected = computed(() => chain.value.diagnoses.find((item) => item.id === selectedId.value) ?? chain.value.diagnoses[0])
const conclusionType = computed(() => selected.value ? classifyDiagnosis(selected.value.kind, selected.value.confidence, store.dataset.settings.diagnosisCertaintyThreshold) : '疑似')
watch(() => store.selectedVehicleId, () => { selectedId.value = '' })
</script>

<template>
  <section class="page">
    <div class="page-heading compact"><div><span class="eyebrow">业务主线 05 / 故障诊断</span><h1>故障诊断与定位</h1><p>关联健康评估、任务工况和异常特征，给出故障部位、置信度及建议检查项。传感器异常不会被报告写成部件故障。<RouterLink to="/report">查看健康分析报告</RouterLink></p></div><RouterLink class="primary-button" to="/prediction">下一步：寿命预测 →</RouterLink></div>
    <VehicleContextBar />
    <TrustNotice />

    <div class="diagnosis-layout">
      <article class="panel diagnosis-list"><header><div><span class="panel-kicker">诊断候选</span><h2>风险排序</h2></div><span>{{ chain.diagnoses.length }} 项</span></header><button v-for="item in chain.diagnoses" :key="item.id" :class="{ active: selected?.id === item.id }" type="button" @click="selectedId = item.id"><span class="diagnosis-icon">{{ Math.round(item.confidence * 100) }}</span><span><strong>{{ item.componentName }}</strong><small>{{ item.conclusion }}</small></span><b>›</b></button></article>
      <article v-if="selected" class="panel diagnosis-detail"><header><div><span class="panel-kicker">诊断详情 · {{ selected.id }}</span><h2>{{ selected.componentName }}</h2></div><span class="mock-chip">模拟</span></header><div class="diagnosis-summary"><div><span>结论类型</span><strong>{{ conclusionType }}</strong></div><div><span>故障模式</span><strong>{{ selected.faultMode }}</strong></div><div><span>定位层级</span><strong>{{ selected.locationLevel }}</strong></div><div><span>诊断结论</span><strong>{{ selected.conclusion }}</strong></div><div><span>置信度</span><strong>{{ Math.round(selected.confidence * 100) }}%</strong></div><div><span>关联任务</span><strong>{{ selected.missionId }}</strong></div></div><div class="evidence-columns"><div><h3>关键证据</h3><ul><li v-for="item in selected.evidence" :key="item">{{ item }}</li></ul></div><div><h3>建议确认项</h3><ul v-if="selected.recommendedChecks.length"><li v-for="item in selected.recommendedChecks" :key="item">{{ item }}</li></ul><p v-else>已审核知识库没有对应检查项</p></div></div><div class="diagnosis-note"><strong>诊断确定门限尚未确认</strong><span>当前不把结论显示为确定故障。诊断结果需结合人工检测和装备保障规程确认。</span></div></article>
    </div>
  </section>
</template>
