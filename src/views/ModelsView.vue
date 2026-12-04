<script setup lang="ts">
import { computed, ref } from 'vue'

import { canPublishModel } from '../domain/access'
import {
  algorithmCapabilities,
  buildAlgorithmExperiment,
  buildSampleCsv,
  sampleDatasetCatalog,
  type SampleDatasetId,
} from '../domain/algorithmCenter'
import {
  createHealthTrainingSet,
  createInitialHealthModel,
  evaluateHealthModel,
  parseLabeledTelemetryCsv,
  predictVehicleHealth,
  splitHealthTrainingSamples,
  trainHealthModelEpoch,
  type HealthModelMetrics,
  type HealthTrainingSample,
  type TrainableHealthModel,
} from '../domain/trainableHealthModel'
import { useDemoStore } from '../stores/demo'

type TabId = 'overview' | 'lab' | 'training' | 'fusion' | 'governance'

const store = useDemoStore()
const activeTab = ref<TabId>('overview')
const activeCapabilityId = ref(algorithmCapabilities[0].id)
const activeSampleId = ref<SampleDatasetId>('normal')
const selectedModelId = ref(store.dataset.modelArtifacts.find((item) => item.status === '候选')?.id ?? store.dataset.modelArtifacts[0].id)
const reportVehicleId = ref(store.selectedVehicle?.id ?? store.dataset.vehicles[0].id)
const reportSymptom = ref('')
const reportHasSound = ref(false)
const reportHasPhoto = ref(false)
const reportMessage = ref('')
const fileName = ref('')
const filePreview = ref<string[]>([])
const fileMessage = ref('')
const importedSamples = ref<HealthTrainingSample[]>([])
const trainedModel = ref<TrainableHealthModel | null>(null)
const trainingProgress = ref(0)
const trainingState = ref<'未训练' | '训练中' | '候选模型已生成'>('未训练')
const trainingMetrics = ref<HealthModelMetrics | null>(null)
const initialLoss = ref<number | null>(null)
const modelSequence = ref(1)

const tabs: Array<{ id: TabId; label: string; note: string }> = [
  { id: 'overview', label: 'AI 能力总览', note: '六类核心技术' },
  { id: 'lab', label: '数据实验台', note: '样例与健康上报' },
  { id: 'training', label: '模型再训练', note: '真实迭代进度' },
  { id: 'fusion', label: '融合判断', note: '数据驱动结果' },
  { id: 'governance', label: '模型治理', note: '发布与审计' },
]

const activeCapability = computed(() => algorithmCapabilities.find((item) => item.id === activeCapabilityId.value)!)
const experiment = computed(() => buildAlgorithmExperiment(store.dataset, activeSampleId.value))
const baseline = computed(() => buildAlgorithmExperiment(store.dataset, 'normal'))
const scoreDelta = computed(() => Math.round((experiment.value.healthScore - baseline.value.healthScore) * 10) / 10)
const selectedModel = computed(() => store.dataset.modelArtifacts.find((item) => item.id === selectedModelId.value)!)
const mayPublish = computed(() => canPublishModel(store.role))
const publishReady = computed(() => selectedModel.value.status === '候选' && selectedModel.value.evaluationPassed && selectedModel.value.reviewedSampleCount >= 20)
const submittedCount = computed(() => store.dataset.ingestionRecords.filter((item) => item.id.startsWith('ING-USER-')).length)
const builtInTrainingSamples = computed(() => createHealthTrainingSet(store.dataset))
const allTrainingSamples = computed(() => [...builtInTrainingSamples.value, ...importedSamples.value])
const inference = computed(() => trainedModel.value ? predictVehicleHealth(trainedModel.value, store.dataset, experiment.value.vehicleId) : null)

function loadSample(sampleId: SampleDatasetId) {
  activeSampleId.value = sampleId
  store.loadAlgorithmSample(sampleId)
  activeTab.value = 'fusion'
}

function downloadSample(sampleId: SampleDatasetId) {
  const sample = sampleDatasetCatalog.find((item) => item.id === sampleId)!
  const blob = new Blob(['\ufeff', buildSampleCsv(store.dataset, sampleId)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${sample.name.replaceAll(' ', '-')}.csv`
  anchor.click()
  URL.revokeObjectURL(url)
}

async function inspectFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  fileName.value = file?.name ?? ''
  filePreview.value = []
  fileMessage.value = ''
  if (!file) return
  if (!file.name.toLowerCase().endsWith('.csv')) {
    fileMessage.value = '当前演示只在浏览器本地预览 CSV；XLSX 将在正式接入阶段支持。'
    return
  }
  if (file.size > 2 * 1024 * 1024) {
    fileMessage.value = '文件超过 2 MB 演示上限，未读取。'
    return
  }
  const text = await file.text()
  const lines = text.split(/\r?\n/).filter(Boolean)
  const required = ['timestamp', 'vehicle_id', 'metric', 'value', 'operating_mode']
  const header = lines[0]?.split(',').map((item) => item.trim().toLowerCase()) ?? []
  const missing = required.filter((item) => !header.includes(item))
  if (missing.length) {
    fileMessage.value = `缺少字段：${missing.join('、')}。文件未进入算法。`
    return
  }
  filePreview.value = lines.slice(0, 6)
  try {
    importedSamples.value = parseLabeledTelemetryCsv(text)
    fileMessage.value = `已在本机生成 ${importedSamples.value.length} 个带标签训练窗口；点击“模型再训练”可融合训练。文件不会上传服务器。`
  } catch (error) {
    importedSamples.value = []
    fileMessage.value = `${error instanceof Error ? error.message : '无法形成训练样本'}；当前仅完成预检，未加入训练。`
  }
}

function startTraining() {
  if (trainingState.value === '训练中') return
  const samples = allTrainingSamples.value
  const { training, validation } = splitHealthTrainingSamples(samples)
  let model = createInitialHealthModel(training, `0.2.${modelSequence.value}`)
  modelSequence.value += 1
  initialLoss.value = evaluateHealthModel(model, validation).loss
  trainingMetrics.value = evaluateHealthModel(model, validation)
  trainingProgress.value = 0
  trainingState.value = '训练中'
  const totalEpochs = 80
  const runEpoch = () => {
    for (let index = 0; index < 4 && model.epoch < totalEpochs; index += 1) model = trainHealthModelEpoch(model, training, 0.18)
    trainingProgress.value = Math.round(model.epoch / totalEpochs * 100)
    trainingMetrics.value = evaluateHealthModel(model, validation)
    trainedModel.value = model
    if (model.epoch < totalEpochs) window.setTimeout(runEpoch, 24)
    else trainingState.value = '候选模型已生成'
  }
  runEpoch()
}

function submitHealthReport() {
  try {
    const modalities: Array<'人工记录' | '照片' | '声音'> = ['人工记录']
    if (reportHasSound.value) modalities.push('声音')
    if (reportHasPhoto.value) modalities.push('照片')
    store.submitHealthReport({
      vehicleId: reportVehicleId.value,
      symptom: reportSymptom.value,
      reporter: store.activeAccount?.name ?? '演示用户',
      modalities,
    })
    reportMessage.value = '上报已形成待复核记录和待审核样本，不会直接改写现网模型。'
    reportSymptom.value = ''
  } catch (error) {
    reportMessage.value = error instanceof Error ? error.message : '上报失败'
  }
}
</script>

<template>
  <section class="page algorithm-page">
    <div class="page-heading algorithm-heading">
      <div>
        <span class="eyebrow">业务主线 10 / AI 核心技术</span>
        <h1>AI 算法模型中心</h1>
        <p>不是“套壳大模型”：集中展示感知、数据处理、健康评价、寿命预测、跨装备泛化与知识增强，并用样例数据证明结果会随输入变化。</p>
      </div>
      <div class="algorithm-summary"><strong>4</strong><span>可运行基线</span><strong>2</strong><span>规划能力</span></div>
    </div>

    <div class="ai-boundary-banner">
      <strong>可信边界</strong>
      <span>当前运行的是可解释演示基线；TCN、1D-CNN、迁移学习、联邦学习和本地大模型尚未以真实权重接入，页面不会伪造训练效果。</span>
    </div>

    <nav class="algorithm-tabs" aria-label="AI 算法模型中心页签">
      <button v-for="tab in tabs" :key="tab.id" type="button" :class="{ active: activeTab === tab.id }" @click="activeTab = tab.id">
        <strong>{{ tab.label }}</strong><small>{{ tab.note }}</small>
      </button>
    </nav>

    <template v-if="activeTab === 'overview'">
      <div class="capability-grid">
        <button v-for="(item, index) in algorithmCapabilities" :key="item.id" type="button" :class="['capability-card', { active: activeCapabilityId === item.id }]" @click="activeCapabilityId = item.id">
          <span class="capability-index">0{{ index + 1 }}</span>
          <span :class="['capability-status', item.status === '可运行基线' ? 'running' : 'planned']">{{ item.status }}</span>
          <small>{{ item.category }}</small><strong>{{ item.title }}</strong><p>{{ item.method }}</p>
        </button>
      </div>
      <article class="panel capability-detail">
        <header><div><span class="panel-kicker">{{ activeCapability.category }}</span><h2>{{ activeCapability.title }}</h2></div><span :class="activeCapability.status === '可运行基线' ? 'live-chip' : 'mock-chip'">{{ activeCapability.status }}</span></header>
        <div class="capability-flow">
          <div><span>输入</span><strong>{{ activeCapability.input }}</strong></div><i>→</i>
          <div><span>算法方法</span><strong>{{ activeCapability.method }}</strong></div><i>→</i>
          <div><span>输出</span><strong>{{ activeCapability.output }}</strong></div>
        </div>
        <footer><strong>限制说明</strong><span>{{ activeCapability.boundary }}</span></footer>
      </article>
    </template>

    <template v-else-if="activeTab === 'lab'">
      <div class="lab-layout">
        <div>
          <article class="panel sample-panel">
            <header><div><span class="panel-kicker">内置样例数据</span><h2>不下载也能直接运行</h2></div><span>{{ sampleDatasetCatalog.length }} 套</span></header>
            <div class="sample-list">
              <article v-for="sample in sampleDatasetCatalog" :key="sample.id">
                <div><span class="sample-letter">{{ sample.name.slice(0, 1) }}</span><div><strong>{{ sample.name }}</strong><p>{{ sample.description }}</p><small>{{ sample.expectedChange }}</small></div></div>
                <footer><button class="secondary-button" type="button" @click="downloadSample(sample.id)">下载 CSV</button><button class="primary-button" type="button" @click="loadSample(sample.id)">直接加载并运行</button></footer>
              </article>
            </div>
          </article>

          <article class="panel import-panel">
            <header><div><span class="panel-kicker">本地数据导入</span><h2>CSV 预检，不上传服务器</h2></div><span class="system-badge">2 MB 上限</span></header>
            <label class="file-drop"><input type="file" accept=".csv,text/csv" @change="inspectFile"><strong>{{ fileName || '选择 CSV 文件' }}</strong><span>必需字段：timestamp、vehicle_id、metric、value、operating_mode</span></label>
            <p v-if="fileMessage" class="import-message">{{ fileMessage }}</p>
            <pre v-if="filePreview.length" class="csv-preview">{{ filePreview.join('\n') }}</pre>
          </article>
        </div>

        <article class="panel report-panel">
          <header><div><span class="panel-kicker">独立健康上报</span><h2>人工事实与意见入口</h2></div><span>{{ submittedCount }} 条本轮上报</span></header>
          <label>上报装备<select v-model="reportVehicleId"><option v-for="vehicle in store.visibleVehicles" :key="vehicle.id" :value="vehicle.id">{{ vehicle.code }} · {{ vehicle.name }}</option></select></label>
          <label>现象描述<textarea v-model="reportSymptom" rows="5" placeholder="例如：行进时右侧负重轮出现间歇异响，停车后减弱。"></textarea></label>
          <div class="modality-options"><label><input v-model="reportHasSound" type="checkbox">含异响录音</label><label><input v-model="reportHasPhoto" type="checkbox">含现场照片</label></div>
          <button class="primary-button" type="button" @click="submitHealthReport">提交待复核记录</button>
          <p v-if="reportMessage" class="report-message">{{ reportMessage }}</p>
          <div class="report-boundary"><strong>不会自动成为训练真值</strong><span>人工上报先进入待复核记录；审核前不改变模型、健康评分或正式知识依据。</span></div>
        </article>
      </div>
    </template>

    <template v-else-if="activeTab === 'training'">
      <div class="training-layout">
        <article class="panel training-panel">
          <header><div><span class="panel-kicker">真实可训练初版</span><h2>健康异常逻辑回归</h2></div><span :class="trainingState === '候选模型已生成' ? 'live-chip' : 'system-badge'">{{ trainingState }}</span></header>
          <p class="training-explain">以每个遥测批次的振动、温度、压力、电压、转速为五维特征，通过梯度下降真实更新权重。当前是合成样例验证，不代表实装准确率。</p>
          <div class="training-source-grid"><div><span>内置训练窗口</span><strong>{{ builtInTrainingSamples.length }}</strong></div><div><span>新导入窗口</span><strong>{{ importedSamples.length }}</strong></div><div><span>训练/验证拆分</span><strong>80% / 20%</strong></div><div><span>目标迭代</span><strong>80 epochs</strong></div></div>
          <div class="training-progress"><div><span>再训练进度</span><strong>{{ trainingProgress }}%</strong></div><i><b :style="{ width: `${trainingProgress}%` }"></b></i><small>每一步都实际执行参数更新；关闭或刷新页面后，本次浏览器内候选模型会清除。</small></div>
          <button class="primary-button" type="button" :disabled="trainingState === '训练中'" @click="startTraining">{{ trainingState === '训练中' ? '正在训练…' : trainedModel ? '融合新数据并再次训练' : '开始真实训练' }}</button>
        </article>
        <article class="panel training-result">
          <header><div><span class="panel-kicker">候选模型评测</span><h2>{{ trainedModel ? `版本 ${trainedModel.version}` : '等待训练' }}</h2></div><span class="mock-chip">验证集指标</span></header>
          <div v-if="trainingMetrics" class="training-metrics"><div><span>损失 Loss</span><strong>{{ trainingMetrics.loss }}</strong><small>初始 {{ initialLoss }}</small></div><div><span>准确率</span><strong>{{ Math.round(trainingMetrics.accuracy * 100) }}%</strong></div><div><span>异常召回率</span><strong>{{ Math.round(trainingMetrics.recall * 100) }}%</strong></div><div><span>虚警率</span><strong>{{ Math.round(trainingMetrics.falseAlarmRate * 100) }}%</strong></div></div>
          <div v-else class="training-empty"><strong>尚未生成候选模型</strong><span>点击左侧开始训练后，这里显示由验证集实时计算的指标。</span></div>
          <div class="report-boundary"><strong>可信边界</strong><span>这是实际可执行的线性分类模型，但训练数据仍是演示样例；只有换成经审核的实装数据并独立验收后，才能用于业务判断。</span></div>
        </article>
      </div>
    </template>

    <template v-else-if="activeTab === 'fusion'">
      <div class="fusion-toolbar">
        <div><span>当前实验样例</span><strong>{{ experiment.sampleName }}</strong><small>{{ experiment.vehicleName }}</small></div>
        <div class="filter-tabs"><button v-for="sample in sampleDatasetCatalog" :key="sample.id" type="button" :class="{ active: activeSampleId === sample.id }" @click="loadSample(sample.id)">{{ sample.name.slice(0, 3) }}</button></div>
      </div>
      <div class="fusion-metrics">
        <article><span>综合健康度</span><strong>{{ experiment.healthScore }}</strong><small :class="scoreDelta < 0 ? 'warning-text' : 'ai-ready'">较正常基线 {{ scoreDelta > 0 ? '+' : '' }}{{ scoreDelta }}</small></article>
        <article><span>模型置信度</span><strong>{{ Math.round(experiment.confidence * 100) }}%</strong><small>已按质量 {{ experiment.qualityScore }} 分修正</small></article>
        <article><span>剩余寿命 RUL</span><strong>{{ experiment.remainingHours ?? '暂停' }}</strong><small>{{ experiment.interval }}</small></article>
        <article><span>运行追溯</span><strong>{{ experiment.runId }}</strong><small>基线版本 {{ experiment.modelVersion }}</small></article>
      </div>
      <article v-if="inference" class="panel live-inference">
        <div><span class="panel-kicker">新推理模型已生效</span><h2>{{ trainedModel?.name }} · V{{ inference.modelVersion }}</h2><p>当前样例由刚生成的候选模型重新推理，不再只显示原有规则结果。</p></div>
        <div><span>异常概率</span><strong>{{ Math.round(inference.anomalyProbability * 100) }}%</strong><small>分类：{{ inference.classification }}</small></div>
        <div><span>模型迭代</span><strong>{{ trainedModel?.epoch }}</strong><small>{{ trainedModel?.trainedSampleCount }} 个训练窗口</small></div>
      </article>
      <article v-else class="inference-hint"><strong>尚未使用新推理模型</strong><span>前往“模型再训练”完成训练后，本区域会显示候选版本、异常概率和推理分类。</span></article>
      <div class="fusion-layout">
        <article class="panel contribution-panel">
          <header><div><span class="panel-kicker">AI 模型融合判断</span><h2>本次结果由哪些能力贡献</h2></div><span class="live-chip">数据驱动</span></header>
          <div class="input-summary"><span>{{ experiment.inputs.telemetryCount.toLocaleString('zh-CN') }} 个遥测点</span><span>{{ experiment.inputs.batchCount }} 个批次</span><span>{{ experiment.inputs.metricCount }} 类指标</span><span>{{ experiment.operatingMode }}工况</span></div>
          <div class="contribution-list"><article v-for="item in experiment.contributions" :key="item.name"><div><strong>{{ item.name }}</strong><span>{{ item.weight }}%</span></div><i><b :style="{ width: `${item.weight}%` }"></b></i><p>{{ item.evidence }}</p></article></div>
        </article>
        <article class="panel conclusion-panel">
          <header><div><span class="panel-kicker">融合输出</span><h2>判断、区间与限制</h2></div><span class="system-badge">{{ experiment.healthLevel }} 级</span></header>
          <div class="fusion-step"><span>01 感知</span><p>从 {{ experiment.inputs.modalities.join('、') }} 中提取与当前工况相关的特征。</p></div>
          <div class="fusion-step"><span>02 诊断</span><p>{{ experiment.diagnosis }}</p></div>
          <div class="fusion-step"><span>03 预测</span><p>{{ experiment.lifeApplicable ? `输出 ${experiment.remainingHours} 摩托小时，区间 ${experiment.interval}` : '因数据条件不满足，暂停寿命数字。' }}</p></div>
          <div class="fusion-boundary"><strong>算法能力提示</strong><p>{{ experiment.boundary }}</p></div>
        </article>
      </div>
    </template>

    <template v-else>
      <div class="model-layout">
        <article class="panel model-list"><header><div><span class="panel-kicker">模型注册表</span><h2>本地模型版本</h2></div></header><button v-for="model in store.dataset.modelArtifacts" :key="model.id" :class="{ active: selectedModel.id === model.id }" type="button" @click="selectedModelId = model.id"><span><strong>{{ model.name }}</strong><small>{{ model.version }} · {{ model.modelType }}</small></span><b :class="`model-status model-${model.status}`">{{ model.status }}</b></button></article>
        <div class="model-main">
          <article class="panel model-detail"><header><div><span class="panel-kicker">{{ selectedModel.id }}</span><h2>{{ selectedModel.name }} {{ selectedModel.version }}</h2></div><span class="system-badge">模型档案</span></header><div class="model-meta"><div><span>适用范围</span><strong>{{ selectedModel.applicableScope }}</strong></div><div><span>已审核样本</span><strong>{{ selectedModel.reviewedSampleCount }}</strong></div><div><span>评测门禁</span><strong :class="selectedModel.evaluationPassed ? 'ai-ready' : 'warning-text'">{{ selectedModel.evaluationPassed ? '通过' : '未通过' }}</strong></div><div><span>漂移状态</span><strong>{{ selectedModel.driftLevel }}</strong></div></div><div class="model-metrics"><p class="mock-chip">演示占位指标，不能作为正式验收结果</p><div><span>演示占位准确率</span><strong>{{ Math.round(selectedModel.metrics.accuracy * 100) }}%</strong><i><b :style="{ width: `${selectedModel.metrics.accuracy * 100}%` }"></b></i></div><div><span>演示占位召回率</span><strong>{{ Math.round(selectedModel.metrics.recall * 100) }}%</strong><i><b :style="{ width: `${selectedModel.metrics.recall * 100}%` }"></b></i></div><div><span>演示占位虚警率</span><strong>{{ Math.round(selectedModel.metrics.falseAlarmRate * 100) }}%</strong><i><b class="warning-bar" :style="{ width: `${selectedModel.metrics.falseAlarmRate * 100}%` }"></b></i></div></div><div class="model-actions"><button v-if="mayPublish && selectedModel.status === '候选'" class="primary-button" type="button" :disabled="!publishReady" @click="store.publishModel(selectedModel.id)">{{ !publishReady ? '评测或样本门禁未通过' : store.pendingSensitive === `publish:${selectedModel.id}` ? '再次确认发布' : '发布候选版本' }}</button><button v-if="mayPublish && selectedModel.status === '已归档'" class="secondary-button" type="button" @click="store.rollbackModel(selectedModel.id)">{{ store.pendingSensitive === `rollback:${selectedModel.id}` ? '再次确认回滚' : '回滚到此版本' }}</button><span v-if="!mayPublish" class="mock-chip">当前角色不能发布或回滚模型</span><span v-if="selectedModel.status === '已发布'" class="live-chip"><span class="status-dot"></span>当前现网版本</span></div></article>
          <article class="panel model-audit"><header><div><span class="panel-kicker">模型操作审计</span><h2>发布与回滚记录</h2></div><span>{{ store.dataset.modelAuditEvents.length }} 条</span></header><div><article v-for="event in [...store.dataset.modelAuditEvents].reverse()" :key="event.id"><span class="audit-action">{{ event.action }}</span><div><strong>{{ event.modelId }}</strong><small>{{ event.reason }}</small></div><div><strong>{{ event.operator }}</strong><small>{{ new Date(event.createdAt).toLocaleString('zh-CN') }}</small></div></article></div></article>
        </div>
      </div>
    </template>
  </section>
</template>
