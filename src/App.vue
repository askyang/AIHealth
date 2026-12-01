<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router'

import { moduleRoutes } from './router'
</script>

<template>
  <div class="app-shell">
    <aside class="sidebar">
      <RouterLink class="brand" to="/" aria-label="返回综合态势">
        <span class="brand-mark">装</span>
        <span><strong>装备智健</strong><small>HEALTH MANAGEMENT</small></span>
      </RouterLink>

      <nav class="main-nav" aria-label="主导航">
        <RouterLink to="/"><span>00</span>综合态势</RouterLink>
        <RouterLink to="/equipment"><span>01</span>装备档案</RouterLink>
        <RouterLink v-for="item in moduleRoutes" :key="item.path" :to="item.path">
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
          <span class="unit-chip">装备保障单位 · 管理机关</span>
          <button class="avatar" type="button" aria-label="当前用户">指</button>
        </div>
      </header>

      <main class="content"><RouterView /></main>
      <footer class="app-footer">装备健康管理平台 · 内网业务系统 · 版本 3.2.6</footer>
    </div>
  </div>
</template>
