<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, RouterView, useRouter } from 'vue-router'

import { rolePaths } from './domain/access'
import { demoGuideSteps } from './domain/demoGuide'
import { moduleRoutes } from './router'
import { useDemoStore } from './stores/demo'

const store = useDemoStore()
const router = useRouter()
const menus = computed(() => {
  const allowed = new Set(rolePaths[store.role])
  return [
    { path: '/', label: '综合态势', step: '00' },
    { path: '/equipment', label: '装备档案', step: '01' },
    ...moduleRoutes,
  ].filter((item) => allowed.has(item.path))
})
const guideStep = computed(() => demoGuideSteps[store.guideIndex])

function onAccountChange(event: Event) {
  store.selectAccount((event.target as HTMLSelectElement).value)
}

function beginGuide() {
  const path = store.startGuide()
  router.push(path)
}

function continueGuide() {
  const path = store.nextGuide()
  if (path) router.push(path)
}
</script>

<template>
  <div class="app-shell">
    <aside class="sidebar">
      <RouterLink class="brand" to="/" aria-label="返回综合态势">
        <span class="brand-mark">装</span>
        <span><strong>装备智健</strong><small>HEALTH MANAGEMENT</small></span>
      </RouterLink>

      <nav class="main-nav" aria-label="主导航">
        <RouterLink v-for="item in menus" :key="item.path" :to="item.path">
          <span>{{ item.step }}</span>{{ item.label }}
        </RouterLink>
      </nav>

      <div class="sidebar-status">
        <div><span class="status-dot"></span>系统运行正常</div>
        <small>内网运行 · 数据链路受控</small>
      </div>
    </aside>

    <div class="workspace">
      <header class="topbar">
        <div>
          <span class="eyebrow">装甲装备智能健康管理平台</span>
          <strong>装备健康管理中心</strong>
        </div>
        <div class="topbar-actions">
          <span class="system-badge"><span class="status-dot"></span>系统在线</span>
          <label class="unit-chip">当前角色
            <select :value="store.activeAccountId" aria-label="切换演示角色" @change="onAccountChange">
              <option v-for="account in store.dataset.accounts" :key="account.id" :value="account.id">{{ account.role }} · {{ account.name }}</option>
            </select>
          </label>
          <button class="avatar" type="button" @click="store.resetDemo()">重置</button>
        </div>
      </header>
      <div v-if="store.guideActive" class="notice-strip">
        <strong>完整演示 {{ store.guideIndex + 1 }}/{{ demoGuideSteps.length }}</strong>
        <span>{{ guideStep.label }}</span>
        <button type="button" @click="continueGuide">下一步</button>
      </div>

      <main class="content"><RouterView /></main>
      <footer class="app-footer">装备健康管理平台 · AI 算法演示版 · 本地基线 v1.1</footer>
    </div>
  </div>
</template>
