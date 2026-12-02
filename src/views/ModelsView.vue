<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { canPublishModel } from '../domain/access'
import { useDemoStore } from '../stores/demo'

const store = useDemoStore()
const mayPublish = computed(() => canPublishModel(store.role))
const selectedId = ref(store.dataset.modelArtifacts.find((item) => item.status === '候选')?.id ?? store.dataset.modelArtifacts[0].id)
const selected = computed(() => store.dataset.modelArtifacts.find((item) => item.id === selectedId.value)!)
const publishedCount = computed(() => store.dataset.modelArtifacts.filter((item) => item.status === '已发布').length)
const candidateCount = computed(() => store.dataset.modelArtifacts.filter((item) => item.status === '候选').length)
const publishReady = computed(() => selected.value.status === '候选' && selected.value.evaluationPassed && selected.value.reviewedSampleCount >= 20)
</script>

<template>
  <section class="page">
    <div class="page-heading compact"><div><span class="eyebrow">业务主线 10 / 模型治理</span><h1>本地模型管理</h1><p>管理模型版本、训练样本、评测门禁、发布回滚和漂移提示，所有操作保留审计记录。</p></div><RouterLink class="primary-button" to="/system">下一步：系统管理 →</RouterLink></div>
    <div class="metric-grid four-columns"><article class="metric-card"><span>模型版本</span><strong>{{ store.dataset.modelArtifacts.length }}</strong><small>三类本地分析能力</small></article><article class="metric-card"><span>现网版本</span><strong>{{ publishedCount }}</strong><small>每类最多一个已发布版本</small></article><article class="metric-card"><span>候选版本</span><strong>{{ candidateCount }}</strong><small>需通过样本与评测门禁</small></article><article class="metric-card"><span>审核样本</span><strong>{{ store.dataset.trainingSamples.filter(item => item.reviewStatus === '已审核').length }}</strong><small>待审核样本不参与训练真值</small></article></div>

    <div class="model-layout">
      <article class="panel model-list"><header><div><span class="panel-kicker">模型注册表</span><h2>本地模型版本</h2></div></header><button v-for="model in store.dataset.modelArtifacts" :key="model.id" :class="{ active: selected.id === model.id }" type="button" @click="selectedId = model.id"><span><strong>{{ model.name }}</strong><small>{{ model.version }} · {{ model.modelType }}</small></span><b :class="`model-status model-${model.status}`">{{ model.status }}</b></button></article>

      <div class="model-main">
        <article class="panel model-detail"><header><div><span class="panel-kicker">{{ selected.id }}</span><h2>{{ selected.name }} {{ selected.version }}</h2></div><span class="system-badge">模型档案</span></header><div class="model-meta"><div><span>适用范围</span><strong>{{ selected.applicableScope }}</strong></div><div><span>已审核样本</span><strong>{{ selected.reviewedSampleCount }}</strong></div><div><span>评测结论</span><strong :class="selected.evaluationPassed ? 'ai-ready' : 'warning-text'">{{ selected.evaluationPassed ? '通过' : '未通过' }}</strong></div><div><span>漂移状态</span><strong>{{ selected.driftLevel }}</strong></div></div><div class="model-metrics"><p class="mock-chip">演示占位，不能作为表8验收结果</p><p>健康分析报告不使用上述演示占位指标。专家改正进入待审核样本，这些数字也不会因此变成结论准确度。</p><div><span>演示占位准确率</span><strong>{{ Math.round(selected.metrics.accuracy * 100) }}%</strong><i><b :style="{ width: `${selected.metrics.accuracy * 100}%` }"></b></i></div><div><span>演示占位召回率</span><strong>{{ Math.round(selected.metrics.recall * 100) }}%</strong><i><b :style="{ width: `${selected.metrics.recall * 100}%` }"></b></i></div><div><span>演示占位虚警率</span><strong>{{ Math.round(selected.metrics.falseAlarmRate * 100) }}%</strong><i><b class="warning-bar" :style="{ width: `${selected.metrics.falseAlarmRate * 100}%` }"></b></i></div></div><div class="model-actions"><button v-if="mayPublish && selected.status === '候选'" class="primary-button" type="button" :disabled="!publishReady" @click="store.publishModel(selected.id)">{{ !publishReady ? '评测或样本门禁未通过' : store.pendingSensitive === `publish:${selected.id}` ? '再次确认发布' : '发布候选版本' }}</button><button v-if="mayPublish && selected.status === '已归档'" class="secondary-button" type="button" @click="store.rollbackModel(selected.id)">{{ store.pendingSensitive === `rollback:${selected.id}` ? '再次确认回滚' : '回滚到此版本' }}</button><span v-if="!mayPublish" class="mock-chip">当前角色不能发布或回滚模型</span><span v-if="selected.status === '已发布'" class="live-chip"><span class="status-dot"></span>当前现网版本</span></div></article>

        <article class="panel model-audit"><header><div><span class="panel-kicker">模型操作审计</span><h2>发布与回滚记录</h2></div><span>{{ store.dataset.modelAuditEvents.length }} 条</span></header><div><article v-for="event in [...store.dataset.modelAuditEvents].reverse()" :key="event.id"><span class="audit-action">{{ event.action }}</span><div><strong>{{ event.modelId }}</strong><small>{{ event.reason }}</small></div><div><strong>{{ event.operator }}</strong><small>{{ new Date(event.createdAt).toLocaleString('zh-CN') }}</small></div></article></div></article>
      </div>
    </div>
  </section>
</template>
