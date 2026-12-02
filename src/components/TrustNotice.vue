<script setup lang="ts">
import { computed } from 'vue'

import { buildHealthReport } from '../domain/healthReport'
import { useDemoStore } from '../stores/demo'

const store = useDemoStore()
const credibility = computed(() => buildHealthReport(store.dataset, store.selectedVehicle.id).credibility)
</script>

<template>
  <div class="notice-strip trust-strip">
    <strong>防误导</strong>
    <span>{{ credibility.confidenceText }}{{ credibility.accuracyText }}</span>
    <span>{{ credibility.missingText }}</span>
  </div>
</template>
