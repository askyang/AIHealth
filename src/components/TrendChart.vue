<script setup lang="ts">
import { computed } from 'vue'

import type { TelemetryPoint } from '../domain/demo'

const props = defineProps<{ points: TelemetryPoint[]; threshold?: number }>()

const geometry = computed(() => {
  const values = props.points.map((point) => point.value)
  const min = Math.min(...values, props.threshold ?? Infinity) - 2
  const max = Math.max(...values, props.threshold ?? -Infinity) + 2
  const range = Math.max(1, max - min)
  const coordinates = props.points.map((point, index) => ({
    x: (index / Math.max(1, props.points.length - 1)) * 100,
    y: 38 - ((point.value - min) / range) * 34,
  }))
  return {
    line: coordinates.map((point) => `${point.x},${point.y}`).join(' '),
    area: `0,40 ${coordinates.map((point) => `${point.x},${point.y}`).join(' ')} 100,40`,
    thresholdY: props.threshold == null ? null : 38 - ((props.threshold - min) / range) * 34,
    min: Math.round(min),
    max: Math.round(max),
  }
})
</script>

<template>
  <div class="trend-chart">
    <span class="axis-label axis-max">{{ geometry.max }}</span><span class="axis-label axis-min">{{ geometry.min }}</span>
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="振动烈度历史趋势">
      <defs><linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#567b61" stop-opacity=".28"/><stop offset="1" stop-color="#567b61" stop-opacity="0"/></linearGradient></defs>
      <line v-for="y in [8, 16, 24, 32]" :key="y" x1="0" :y1="y" x2="100" :y2="y" class="grid-line" />
      <line v-if="geometry.thresholdY !== null" x1="0" :y1="geometry.thresholdY" x2="100" :y2="geometry.thresholdY" class="threshold-line" />
      <polygon :points="geometry.area" fill="url(#trendFill)" />
      <polyline :points="geometry.line" class="trend-line" />
    </svg>
    <div class="chart-legend"><span><i class="legend-line"></i>振动烈度</span><span><i class="legend-threshold"></i>关注阈值</span></div>
  </div>
</template>
