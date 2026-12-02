<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { answerKnowledgeQuestion, searchKnowledge, type GroundedAnswer } from '../domain/knowledgeModels'
import { useDemoStore } from '../stores/demo'

const store = useDemoStore()
const query = ref('')
const question = ref('负重轮轴承异响如何检查')
const answer = ref<GroundedAnswer>(answerKnowledgeQuestion(store.dataset, question.value))
const results = computed(() => searchKnowledge(store.dataset, query.value))
const pendingEntries = computed(() => store.dataset.knowledgeEntries.filter((item) => item.reviewStatus === '待审核'))
const expertFeedback = computed(() => store.dataset.trainingSamples.filter((item) => item.label === '专家改正，待反哺'))
const recentMedia = computed(() => store.dataset.ingestionRecords.filter((item) => item.sourceType === '人工多模态').slice(0, 6))

function askQuestion() {
  answer.value = answerKnowledgeQuestion(store.dataset, question.value)
}
</script>

<template>
  <section class="page">
    <div class="page-heading compact"><div><span class="eyebrow">业务主线 09 / 本地知识服务</span><h1>多模态知识中心</h1><span class="mock-chip">模拟</span><p>将人工意见、照片、异响声音和维修确认结果沉淀为有出处、可审核的本地知识。报告只引用已审核条目。<RouterLink to="/report">查看健康分析报告</RouterLink></p></div><RouterLink class="primary-button" to="/models">下一步：模型管理 →</RouterLink></div>
    <div class="notice-strip"><strong>人机回流</strong><span>专家改正记为待审核样本，审核前不进入知识依据，也不改写现网模型。当前待反哺 {{ expertFeedback.length }} 条。</span></div>
    <div class="knowledge-metrics metric-grid four-columns"><article class="metric-card"><span>已审核知识</span><strong>{{ store.dataset.knowledgeEntries.length - pendingEntries.length }}</strong><small>仅已审核内容参与问答</small></article><article class="metric-card"><span>待审核知识</span><strong>{{ pendingEntries.length }}</strong><small>禁止进入回答依据</small></article><article class="metric-card"><span>多模态记录</span><strong>{{ store.dataset.ingestionRecords.filter(item => item.sourceType === '人工多模态').length }}</strong><small>文字 / 照片 / 声音</small></article><article class="metric-card"><span>训练样本</span><strong>{{ store.dataset.trainingSamples.length }}</strong><small>含人工审核状态</small></article></div>

    <div class="knowledge-layout">
      <article class="panel knowledge-search"><header><div><span class="panel-kicker">本地知识检索</span><h2>故障与维修知识</h2></div><span class="system-badge">资料库</span></header><label class="knowledge-input"><span>⌕</span><input v-model="query" type="search" placeholder="搜索部件、征兆或维修反馈"></label><div class="knowledge-results"><button v-for="entry in results" :key="entry.id" type="button"><span class="knowledge-doc">知</span><span><strong>{{ entry.title }}</strong><small>{{ entry.symptom }} · {{ entry.sourceTitle }} · {{ entry.location }} {{ entry.version }}</small></span><b>{{ entry.id }}</b></button><div v-if="!results.length" class="empty-result">已审核知识库中没有匹配条目。</div></div></article>

      <article class="panel qa-panel"><header><div><span class="panel-kicker">本地检索增强问答</span><h2>有依据回答</h2></div><span class="system-badge">离线检索</span></header><div class="qa-composer"><input v-model="question" @keyup.enter="askQuestion"><button type="button" @click="askQuestion">查询知识</button></div><div :class="['qa-answer', { refusal: !answer.grounded }]"><strong>{{ answer.grounded ? '本地知识回答' : '安全拒答' }}</strong><p>{{ answer.answer }}</p><div v-if="answer.citations.length"><span>引用出处</span><i v-for="citation in answer.citations" :key="citation">{{ citation }}</i></div></div><footer>回答仅使用已审核知识，不调用互联网服务，不替代装备保障规程。</footer></article>
    </div>

    <article class="panel media-knowledge"><header><div><span class="panel-kicker">多模态资料审核</span><h2>人工上报附件与诊断意见</h2></div><span>当前展示元数据，媒体文件尚未接入</span></header><div><article v-for="record in recentMedia" :key="record.id"><div class="media-preview"><span v-if="record.modalities.includes('照片')">▧</span><span v-if="record.modalities.includes('声音')">◖)))</span></div><strong>{{ record.vehicleId }}</strong><p>{{ record.operatorOpinion }}</p><footer><span v-for="modality in record.modalities" :key="modality">{{ modality }}</span><b :class="record.status === '已入库' ? 'ai-ready' : 'warning-text'">{{ record.status }}</b></footer></article></div></article>
  </section>
</template>
