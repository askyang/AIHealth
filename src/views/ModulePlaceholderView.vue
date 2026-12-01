<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

import { moduleRoutes } from '../router'

const props = defineProps<{ title: string; step: string }>()
const currentIndex = computed(() => moduleRoutes.findIndex((item) => item.step === props.step))
const nextRoute = computed(() => moduleRoutes[currentIndex.value + 1])
</script>

<template>
  <section class="page placeholder-page">
    <div class="page-heading compact"><div><span class="eyebrow">业务主线 {{ step }}</span><h1>{{ title }}</h1><p>模块入口已接入统一业务线，详细能力将在对应子阶段实现。</p></div></div>
    <article class="panel placeholder-card"><span class="big-step">{{ step }}</span><div><span class="mock-chip">模块化建设中</span><h2>{{ title }}</h2><p>当前骨架已经保留数据契约、路由与下一步流转位置，不使用孤立静态页面冒充完成。</p><RouterLink v-if="nextRoute" class="primary-button" :to="nextRoute.path">下一步：{{ nextRoute.label }} →</RouterLink><RouterLink v-else class="primary-button" to="/">返回综合态势 →</RouterLink></div></article>
  </section>
</template>
