<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'

import { useDemoStore } from '../stores/demo'

const store = useDemoStore()
const activeTab = ref<'overview' | 'accounts' | 'sources' | 'settings' | 'audit'>('overview')
const snapshot = computed(() => store.dataset)
const form = reactive({
  syncIntervalMinutes: store.dataset.settings.syncIntervalMinutes,
  rawRetentionDays: store.dataset.settings.rawRetentionDays,
  resultRetentionDays: store.dataset.settings.resultRetentionDays,
  alertThreshold: store.dataset.settings.alertThreshold,
  auditEnabled: store.dataset.settings.auditEnabled,
  offlineMode: store.dataset.settings.offlineMode,
})
const query = ref('')
const saveMessage = ref('')
const filteredAccounts = computed(() => snapshot.value.accounts.filter((item) => `${item.name}${item.role}${item.organization}`.includes(query.value)))
const tabs = [
  ['overview', '组织机构'], ['accounts', '账号与角色'], ['sources', '数据源配置'], ['settings', '运行参数'], ['audit', '审计日志'],
] as const

watch(() => store.dataset.settings, (settings) => {
  form.syncIntervalMinutes = settings.syncIntervalMinutes
  form.rawRetentionDays = settings.rawRetentionDays
  form.resultRetentionDays = settings.resultRetentionDays
  form.alertThreshold = settings.alertThreshold
  form.auditEnabled = settings.auditEnabled
  form.offlineMode = settings.offlineMode
})

function saveSettings() {
  try {
    store.saveSettings({ ...form })
    saveMessage.value = '参数已保存，变更已写入审计日志。'
  } catch (error) {
    saveMessage.value = error instanceof Error ? error.message : '参数保存失败'
  }
}
</script>

<template>
  <section class="page system-page">
    <div class="page-heading compact"><div><span class="eyebrow">平台管理 / SYSTEM ADMINISTRATION</span><h1>系统管理</h1><p>管理组织、账号权限、数据接入策略、运行参数和安全审计。</p></div><span class="system-health"><i></i>平台服务正常</span></div>
    <div class="system-summary"><article><span>纳管组织</span><strong>{{ snapshot.organizations.length }}</strong><small>1 个中心 · 4 个保障分队</small></article><article><span>有效账号</span><strong>{{ snapshot.accounts.filter(item => item.status === '正常').length }}</strong><small>角色权限按职责分离</small></article><article><span>数据源</span><strong>{{ snapshot.dataSources.length }}</strong><small>{{ snapshot.dataSources.filter(item => item.status === '正常').length }} 路运行正常</small></article><article><span>审计记录</span><strong>{{ snapshot.auditEvents.length }}</strong><small>关键操作全程留痕</small></article></div>
    <div class="system-console panel">
      <nav class="system-tabs" aria-label="系统管理功能"><button v-for="tab in tabs" :key="tab[0]" type="button" :class="{ active: activeTab === tab[0] }" @click="activeTab = tab[0]">{{ tab[1] }}</button></nav>
      <section v-if="activeTab === 'overview'" class="system-section"><header><div><span class="panel-kicker">组织目录</span><h2>保障组织与装备归属</h2></div></header><div class="org-tree"><article v-for="(organization, index) in snapshot.organizations" :key="organization.id" :class="{ root: index === 0 }"><span class="org-code">{{ organization.code }}</span><div><strong>{{ organization.name }}</strong><small>{{ organization.id }} · {{ organization.equipmentCount }} 台装备</small></div><b>{{ organization.status }}</b></article></div></section>
      <section v-else-if="activeTab === 'accounts'" class="system-section"><header><div><span class="panel-kicker">访问控制</span><h2>账号与角色授权</h2></div><label class="system-search">检索<input v-model="query" placeholder="姓名、角色或组织"></label></header><table class="admin-table"><thead><tr><th>账号</th><th>姓名</th><th>角色</th><th>所属组织</th><th>最近活动</th><th>状态</th></tr></thead><tbody><tr v-for="account in filteredAccounts" :key="account.id"><td>{{ account.id }}</td><td><strong>{{ account.name }}</strong></td><td>{{ account.role }}</td><td>{{ account.organization }}</td><td>{{ account.lastActive }}</td><td><span :class="`admin-state state-${account.status}`">{{ account.status }}</span></td></tr></tbody></table></section>
      <section v-else-if="activeTab === 'sources'" class="system-section"><header><div><span class="panel-kicker">接入管理</span><h2>离线与周期同步数据源</h2></div></header><div class="source-admin-grid"><article v-for="source in snapshot.dataSources" :key="source.id"><div><span>{{ source.id }}</span><strong>{{ source.name }}</strong></div><b :class="`text-${source.status}`">{{ source.status }}</b><dl><div><dt>接入方式</dt><dd>{{ source.protocol }}</dd></div><div><dt>同步周期</dt><dd>{{ source.interval }}</dd></div><div><dt>最近同步</dt><dd>{{ source.lastSync }}</dd></div></dl><button type="button">查看接入记录</button></article></div></section>
      <section v-else-if="activeTab === 'settings'" class="system-section"><header><div><span class="panel-kicker">运行策略</span><h2>平台参数配置</h2></div></header><form class="settings-form" @submit.prevent="saveSettings"><label><span>周期同步间隔<small>车载总线与传感器批次接收频率</small></span><input v-model.number="form.syncIntervalMinutes" type="number" min="15" max="1440"><em>分钟</em></label><label><span>原始数据保留<small>不少于 30 天</small></span><input v-model.number="form.rawRetentionDays" type="number" min="30"><em>天</em></label><label><span>结果保留<small>特征与评估结果不少于 3 年</small></span><input v-model.number="form.resultRetentionDays" type="number" min="1095"><em>天</em></label><label><span>诊断确定门限<small>需求未给出数值，未确认前不显示确定故障</small></span><strong>未确认</strong></label><label><span>健康预警阈值<small>健康评分低于该值时进入预警计算</small></span><input v-model.number="form.alertThreshold" type="number" min="40" max="95"><em>分</em></label><label class="switch-row"><span>操作审计<small>记录配置、权限和业务处置操作</small></span><input v-model="form.auditEnabled" type="checkbox"></label><label class="switch-row"><span>本地离线模式<small>禁止向外部服务传输装备业务数据</small></span><input v-model="form.offlineMode" type="checkbox"></label><footer><span>{{ saveMessage }}</span><button class="primary-button" type="submit">保存运行参数</button></footer></form></section>
      <section v-else class="system-section"><header><div><span class="panel-kicker">安全审计</span><h2>关键操作日志</h2></div></header><table class="admin-table"><thead><tr><th>日志编号</th><th>时间</th><th>操作人员</th><th>操作事项</th><th>对象</th><th>结果</th></tr></thead><tbody><tr v-for="event in snapshot.auditEvents" :key="event.id"><td>{{ event.id }}</td><td>{{ event.createdAt }}</td><td>{{ event.operator }}</td><td><strong>{{ event.action }}</strong></td><td>{{ event.target }}</td><td><span :class="`admin-state result-${event.result}`">{{ event.result }}</span></td></tr></tbody></table></section>
    </div>
  </section>
</template>
