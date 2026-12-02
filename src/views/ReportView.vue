<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'

import VehicleContextBar from '../components/VehicleContextBar.vue'
import { canAmendReport } from '../domain/access'
import { buildHealthReport } from '../domain/healthReport'
import { useDemoStore } from '../stores/demo'

const store = useDemoStore()
const report = computed(() => buildHealthReport(store.dataset, store.selectedVehicle.id))
const mayAmend = computed(() => canAmendReport(store.role))
const draft = ref('')

watch(() => store.selectedVehicleId, () => store.recordReport(), { immediate: true })
watch(() => `${store.selectedVehicle.id}:${report.value.amendment?.amendedAt ?? ''}`, () => {
  draft.value = report.value.judgment
}, { immediate: true })

function saveAmendment() {
  store.amendReport(draft.value)
}

function exportPdf() {
  const previousTitle = document.title
  document.title = report.value.title
  const restore = () => {
    document.title = previousTitle
    window.removeEventListener('afterprint', restore)
  }
  window.addEventListener('afterprint', restore)
  window.print()
}
</script>

<template>
  <section class="page">
    <div class="page-heading compact report-screen-only">
      <div><span class="eyebrow">业务主线 12 / 正式输出</span><h1>健康分析报告</h1><p>按一张 A4 排版。导出时在打印窗口选择“存储为 PDF”。台账只使用已有记录，缺项不补成数字。</p></div>
      <div class="heading-actions">
        <button class="primary-button" type="button" @click="exportPdf">导出 PDF</button>
        <RouterLink class="secondary-button" to="/knowledge">下一步：知识中心 →</RouterLink>
      </div>
    </div>
    <div class="report-screen-only"><VehicleContextBar /></div>

    <div class="report-stage">
      <article class="report-sheet">
        <h2>{{ report.title }}</h2>
        <p class="report-meta">生成时间：{{ report.generatedAt }} | 台账事实、知识库依据、分析判断分区呈现</p>

        <h3>一、对象概况</h3>
        <table class="report-grid report-overview">
          <thead><tr><th>字段</th><th>内容</th><th>字段</th><th>内容</th></tr></thead>
          <tbody>
            <tr><td>对象名称</td><td>{{ report.overview.name }}</td><td>装备类别</td><td>{{ report.overview.category }}</td></tr>
            <tr><td>车权号/编号</td><td>{{ report.overview.code }}</td><td>所在位置</td><td>{{ report.overview.location }}</td></tr>
            <tr><td>当前状态</td><td>{{ report.overview.status }}</td><td>健康评分</td><td><span :class="`level level-${report.overview.healthLevel.toLowerCase()}`">{{ report.overview.healthLevel }}</span> {{ report.overview.healthScore }}</td></tr>
            <tr><td>使用分队</td><td>{{ report.overview.unitName }}</td><td>任务环境</td><td>{{ report.overview.taskEnvironment }}</td></tr>
            <tr><td>最近工况</td><td>{{ report.overview.operatingMode }}</td><td>数据质量</td><td>{{ report.overview.qualityScore ?? '未记录' }}</td></tr>
          </tbody>
        </table>

        <h3>二、台账事实</h3>
        <table class="report-grid report-ledger">
          <thead><tr><th>指标/事件</th><th>当前值</th><th>状态</th><th>采集时间</th><th>数据来源</th></tr></thead>
          <tbody>
            <tr v-for="row in report.ledger" :key="row.id"><td>{{ row.label }}</td><td>{{ row.value }}</td><td><span :class="`report-chip chip-${row.status}`">{{ row.status }}</span></td><td>{{ row.collectedAt }}</td><td>{{ row.source }}</td></tr>
          </tbody>
        </table>
        <div v-if="report.systems.length" class="report-systems"><span v-for="item in report.systems" :key="item.name" :class="`report-chip chip-level-${item.level}`">{{ item.name }} {{ item.score }} · {{ item.level }}</span></div>

        <h3>三、知识库依据</h3>
        <p v-if="report.knowledgeNotice">{{ report.knowledgeNotice }}</p>
        <article v-for="(item, index) in report.knowledge" :key="item.id" class="report-knowledge">
          <strong>{{ index + 1 }}. {{ item.title }}{{ item.title.endsWith('。') ? '' : '。' }}</strong> <span class="report-chip chip-已审核">已审核</span>
          <p>文档：{{ item.document }} | 定位：{{ item.location }}</p>
          <p>证据片段：{{ item.excerpt }}</p>
        </article>

        <h3>四、健康分析判断</h3>
        <p class="report-risk-line"><strong>风险等级：</strong><span :class="`report-chip chip-风险-${report.riskLevel}`">{{ report.riskLevel }}</span><span v-for="alert in report.alerts" :key="alert.id" :class="`report-chip chip-${alert.level}`">{{ alert.level }} · {{ alert.title }}</span></p>
        <p class="report-judgment">{{ report.judgment }}</p>
        <p v-if="report.lifeApplicable">寿命：{{ report.lifeNote }}</p>
        <p v-else>寿命预测已暂停：{{ report.lifeNote }}</p>
        <h4>判断依据</h4>
        <ul><li v-for="reason in report.reasons" :key="reason.id">{{ reason.text }}</li></ul>
        <h4>数据缺口</h4>
        <p class="report-gap-line"><span v-for="gap in report.gaps" :key="gap" class="report-chip chip-待补充">待补充 · {{ gap }}</span></p>
        <h4>可信度与防误导</h4>
        <table class="report-grid">
          <thead><tr><th>机制</th><th>本次说明</th></tr></thead>
          <tbody>
            <tr><td>置信度</td><td>{{ report.credibility.confidenceText }}{{ report.credibility.accuracyText }}</td></tr>
            <tr><td>来源溯源</td><td>{{ report.credibility.sources.join('；') }}。{{ report.credibility.conflictText }}</td></tr>
            <tr><td>缺失提示</td><td>{{ report.credibility.missingText }}</td></tr>
            <tr><td>专家回流</td><td>{{ report.credibility.feedbackText }}</td></tr>
          </tbody>
        </table>
        <p v-if="report.amendment">本判断已由 {{ report.amendment.operator }} 改正。系统初稿：{{ report.systemJudgment }}</p>

        <footer class="report-footer"><span>装备健康智能管理系统</span><span><b>第 1 页</b><small>北京金阳正华</small></span></footer>
      </article>
    </div>

    <form v-if="mayAmend" class="report-amend report-screen-only" @submit.prevent="saveAmendment">
      <label>改正判断<textarea v-model="draft" rows="4"></textarea></label>
      <button class="primary-button" type="submit">保存改正</button>
    </form>
    <p v-else class="report-screen-only">当前角色只能查看报告。</p>
  </section>
</template>
