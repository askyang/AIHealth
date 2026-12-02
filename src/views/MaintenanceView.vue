<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'

import VehicleContextBar from '../components/VehicleContextBar.vue'
import { buildMaintenancePlan } from '../domain/maintenance'
import { useDemoStore } from '../stores/demo'

const store = useDemoStore()
const orders = computed(() => store.dataset.workOrders.filter((item) => item.vehicleId === store.selectedVehicleId))
const selectedOrderId = ref('')
const selectedOrder = computed(() => orders.value.find((item) => item.id === selectedOrderId.value) ?? orders.value.find((item) => item.status !== '已完成') ?? orders.value[0])
const plan = computed(() => selectedOrder.value ? buildMaintenancePlan(store.dataset, selectedOrder.value.id) : undefined)
const feedback = computed(() => store.dataset.maintenanceFeedback.find((item) => item.workOrderId === selectedOrder.value?.id))
const actionLabel = computed(() => selectedOrder.value?.status === '待派发' ? '确认方案并派发' : selectedOrder.value?.status === '执行中' ? '登记完成并修后验证' : '维修闭环已完成')
watch(() => store.selectedVehicleId, () => { selectedOrderId.value = '' })

function advanceSelectedOrder() {
  if (!selectedOrder.value) return
  selectedOrderId.value = selectedOrder.value.id
  store.advanceMaintenance(selectedOrder.value.id)
}
</script>

<template>
  <section class="page">
    <div class="page-heading compact"><div><span class="eyebrow">业务主线 08 / 维修保障</span><h1>维修决策与作业闭环</h1><p>把风险结论转为维修方案，校验备件与工时，并将修后结果回流为训练样本。修后评分会进入报告，数据缺口仍阻止无条件出动结论。</p></div><RouterLink class="primary-button" to="/report">下一步：健康分析报告 →</RouterLink></div>
    <VehicleContextBar />

    <div class="maintenance-flow"><span class="done">风险结论</span><i>→</i><span :class="{ done: selectedOrder?.status !== '待派发' }">方案确认</span><i>→</i><span :class="{ done: selectedOrder?.status === '执行中' || selectedOrder?.status === '已完成' }">工单执行</span><i>→</i><span :class="{ done: selectedOrder?.status === '已完成' }">修后验证</span><i>→</i><span :class="{ done: feedback }">样本回流</span></div>

    <div class="maintenance-layout">
      <article class="panel maintenance-orders"><header><div><span class="panel-kicker">维修工单</span><h2>当前装备任务</h2></div><span>{{ orders.length }} 条</span></header><button v-for="order in orders" :key="order.id" :class="{ active: selectedOrder?.id === order.id }" type="button" @click="selectedOrderId = order.id"><span><strong>{{ order.title }}</strong><small>{{ order.id }} · {{ order.alertId }}</small></span><b :class="`workflow-status workflow-${order.status}`">{{ order.status }}</b></button></article>

      <div v-if="plan" class="maintenance-main">
        <article class="panel maintenance-plan"><header><div><span class="panel-kicker">维修建议</span><h2>{{ plan.level }}方案</h2></div><span class="system-badge">人员确认后执行</span></header><div class="plan-summary"><div><span>维修级别</span><strong>{{ plan.level }}</strong></div><div><span>维修时机</span><strong>{{ plan.timing }}</strong></div><div><span>预计工时</span><strong>{{ plan.estimatedHours }} 小时</strong></div><div><span>所需备件</span><strong>{{ plan.requiredPart.name }}</strong></div><div><span>资源校验</span><strong :class="{ danger: plan.resourceStatus === '库存不足' }">{{ plan.resourceStatus }}</strong></div><div><span>现有库存</span><strong>{{ plan.requiredPart.stock }} 件</strong></div></div><p v-if="plan.alternative">{{ plan.alternative }}：{{ plan.alternativeReason }}</p><div class="plan-reasons"><h3>推荐依据</h3><ol><li v-for="reason in plan.reasons" :key="reason">{{ reason }}</li></ol></div><button class="primary-button plan-action" type="button" :disabled="selectedOrder?.status === '已完成' || plan.resourceStatus === '库存不足'" @click="advanceSelectedOrder">{{ actionLabel }}</button></article>

        <article class="panel repair-result"><header><div><span class="panel-kicker">修后验证与学习回流</span><h2>{{ feedback ? '闭环结果已登记' : '等待作业完成' }}</h2></div><span :class="feedback ? 'ai-ready' : 'mock-chip'">{{ feedback ? '已形成训练样本' : '尚未回流' }}</span></header><div v-if="feedback" class="result-grid"><div><span>实际工时</span><strong>{{ feedback.actualHours }} h</strong></div><div><span>修后评分</span><strong>{{ feedback.verifiedScore }}</strong></div><div><span>确认结论</span><strong>{{ feedback.conclusion }}</strong></div><div><span>样本状态</span><strong>待人工审核</strong></div></div><div v-else class="empty-result">完成维修后将关闭预警、按同一评分规则回写整车和最新评估、扣减备件，并产生待审核训练样本。库存为 0 时给出调剂或延期，不显示资源满足。</div></article>
      </div>
    </div>
  </section>
</template>
