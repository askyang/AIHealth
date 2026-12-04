<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

import type { AiDecisionChain } from '../domain/aiAnalysis'
import {
  buildTwinAssemblies,
  defaultVehicleModelSource,
  type TwinAssemblyId,
  type VehicleModelSource,
} from '../domain/vehicleTwin'

const props = withDefaults(defineProps<{
  chain: AiDecisionChain
  modelSource?: VehicleModelSource
}>(), { modelSource: () => defaultVehicleModelSource })

const host = ref<HTMLElement>()
const assemblies = computed(() => buildTwinAssemblies(props.chain))
const selectedId = ref<TwinAssemblyId>('running')
const exploded = ref(false)
const selectedAssembly = computed(() => assemblies.value.find((item) => item.id === selectedId.value) ?? assemblies.value[0])

let renderer: THREE.WebGLRenderer | undefined
let controls: OrbitControls | undefined
let frame = 0
let observer: ResizeObserver | undefined
let scene: THREE.Scene | undefined
let camera: THREE.PerspectiveCamera | undefined
let outline: THREE.BoxHelper | undefined
const assemblyGroups = new Map<TwinAssemblyId, THREE.Group>()
const healthMaterials = new Map<TwinAssemblyId, THREE.MeshStandardMaterial[]>()

const palette = {
  良好: { color: 0x657c62, emissive: 0x18351f },
  关注: { color: 0xa17d39, emissive: 0x5c3906 },
  风险: { color: 0xa64f48, emissive: 0x681713 },
}

function materialFor(id: TwinAssemblyId, color = 0x657c62) {
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.64, metalness: 0.28 })
  const list = healthMaterials.get(id) ?? []
  list.push(material)
  healthMaterials.set(id, list)
  return material
}

function mesh(group: THREE.Group, id: TwinAssemblyId, geometry: THREE.BufferGeometry, position: [number, number, number], color?: number, rotation?: [number, number, number]) {
  const item = new THREE.Mesh(geometry, materialFor(id, color))
  item.position.set(...position)
  if (rotation) item.rotation.set(...rotation)
  item.castShadow = true
  item.receiveShadow = true
  item.userData.assemblyId = id
  group.add(item)
  return item
}

function createGroup(id: TwinAssemblyId, base: [number, number, number]) {
  const group = new THREE.Group()
  group.name = id
  group.position.set(...base)
  group.userData = { assemblyId: id, base: new THREE.Vector3(...base) }
  assemblyGroups.set(id, group)
  return group
}

function buildHull() {
  const group = createGroup('hull', [0, 0, 0])
  mesh(group, 'hull', new THREE.BoxGeometry(5.7, 0.62, 2.55), [0, 0.78, 0], 0x596d58)
  mesh(group, 'hull', new THREE.BoxGeometry(4.9, 0.54, 2.2), [-0.1, 1.32, 0], 0x6b8068)
  const glacis = mesh(group, 'hull', new THREE.BoxGeometry(1.05, 0.42, 2.18), [2.38, 1.45, 0], 0x71866d)
  glacis.rotation.z = -0.32
  mesh(group, 'hull', new THREE.BoxGeometry(1.3, 0.2, 1.35), [-1.55, 1.67, 0], 0x4f624f)
  return group
}

function buildTurret() {
  const group = createGroup('turret', [0.35, 0, 0])
  mesh(group, 'turret', new THREE.CylinderGeometry(1.22, 1.38, 0.28, 32), [0, 1.78, 0], 0x4f624f)
  mesh(group, 'turret', new THREE.CylinderGeometry(1.02, 1.2, 0.72, 10), [0, 2.15, 0], 0x687c63)
  mesh(group, 'turret', new THREE.CylinderGeometry(0.38, 0.5, 0.2, 24), [-0.15, 2.61, 0], 0x4a5d4b)
  mesh(group, 'turret', new THREE.CylinderGeometry(0.27, 0.27, 0.12, 24), [-0.15, 2.76, 0], 0x29392d)
  return group
}

function buildWeapon() {
  const group = createGroup('weapon', [0.35, 0, 0])
  mesh(group, 'weapon', new THREE.CylinderGeometry(0.14, 0.19, 3.8, 20), [2.25, 2.28, 0], 0x3d4e40, [0, 0, Math.PI / 2])
  mesh(group, 'weapon', new THREE.CylinderGeometry(0.23, 0.23, 0.62, 20), [4.15, 2.28, 0], 0x2c3b30, [0, 0, Math.PI / 2])
  mesh(group, 'weapon', new THREE.CylinderGeometry(0.09, 0.09, 2.65, 16), [1.95, 1.87, -0.72], 0x465848, [0, 0, Math.PI / 2])
  return group
}

function buildRunningGear() {
  const group = createGroup('running', [0, 0, 0])
  for (const side of [-1, 1]) {
    mesh(group, 'running', new THREE.BoxGeometry(5.8, 0.18, 0.48), [-0.08, 0.28, side * 1.38], 0x26332a)
    mesh(group, 'running', new THREE.BoxGeometry(5.8, 0.18, 0.48), [-0.08, 0.83, side * 1.38], 0x26332a)
    for (let index = 0; index < 6; index += 1) {
      const wheel = mesh(group, 'running', new THREE.CylinderGeometry(index === 0 || index === 5 ? 0.48 : 0.4, index === 0 || index === 5 ? 0.48 : 0.4, 0.3, 24), [-2.25 + index * 0.87, 0.55, side * 1.41], index === 0 || index === 5 ? 0x425447 : 0x35463a, [Math.PI / 2, 0, 0])
      const hub = mesh(group, 'running', new THREE.CylinderGeometry(0.13, 0.13, 0.32, 20), [wheel.position.x, 0.55, side * 1.42], 0x1f2b23, [Math.PI / 2, 0, 0])
      hub.userData.assemblyId = 'running'
    }
  }
  return group
}

function updateHealthMaterials(time = 0) {
  for (const assembly of assemblies.value) {
    const state = palette[assembly.status]
    const pulse = assembly.status === '风险' ? 0.52 + Math.sin(time * 0.006) * 0.32 : assembly.status === '关注' ? 0.24 + Math.sin(time * 0.003) * 0.1 : 0.08
    for (const material of healthMaterials.get(assembly.id) ?? []) {
      material.color.setHex(state.color)
      material.emissive.setHex(state.emissive)
      material.emissiveIntensity = pulse
    }
  }
}

function selectAssembly(id: TwinAssemblyId) {
  selectedId.value = id
  const group = assemblyGroups.get(id)
  if (!group || !scene) return
  if (outline) scene.remove(outline)
  outline = new THREE.BoxHelper(group, palette[selectedAssembly.value.status].color)
  outline.material.depthTest = false
  outline.material.transparent = true
  outline.material.opacity = 0.9
  scene.add(outline)
}

function applyExplodedState() {
  const offsets: Record<TwinAssemblyId, THREE.Vector3> = {
    hull: new THREE.Vector3(0, 0, 0),
    turret: new THREE.Vector3(0, 1.1, 0),
    weapon: new THREE.Vector3(1.2, 1.1, 0),
    running: new THREE.Vector3(0, -0.2, 1.35),
  }
  for (const [id, group] of assemblyGroups) {
    const base = group.userData.base as THREE.Vector3
    group.position.copy(base).add(exploded.value ? offsets[id] : new THREE.Vector3())
  }
  outline?.update()
}

function toggleExploded() {
  exploded.value = !exploded.value
  applyExplodedState()
}

onMounted(() => {
  if (!host.value) return
  scene = new THREE.Scene()
  scene.background = new THREE.Color(0xeef2ea)
  scene.fog = new THREE.Fog(0xeef2ea, 14, 25)
  camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100)
  camera.position.set(9.2, 5.8, 9.4)
  renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.outputColorSpace = THREE.SRGBColorSpace
  host.value.appendChild(renderer.domElement)

  scene.add(new THREE.HemisphereLight(0xf8fff4, 0x293b30, 2.8))
  const key = new THREE.DirectionalLight(0xffffff, 3.1)
  key.position.set(6, 10, 7)
  key.castShadow = true
  scene.add(key)
  scene.add(buildHull(), buildTurret(), buildWeapon(), buildRunningGear())

  const ground = new THREE.Mesh(new THREE.CircleGeometry(6.6, 64), new THREE.MeshStandardMaterial({ color: 0xd9e1d4, roughness: 1 }))
  ground.rotation.x = -Math.PI / 2
  ground.position.y = 0.06
  ground.receiveShadow = true
  scene.add(ground)
  const grid = new THREE.GridHelper(11, 22, 0x9cac99, 0xcad3c5)
  grid.position.y = 0.065
  scene.add(grid)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.minDistance = 7
  controls.maxDistance = 17
  controls.maxPolarAngle = Math.PI / 2.05
  controls.target.set(0.4, 1.25, 0)

  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  renderer.domElement.addEventListener('pointerdown', (event) => {
    const rect = renderer!.domElement.getBoundingClientRect()
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
    raycaster.setFromCamera(pointer, camera!)
    const hit = raycaster.intersectObjects([...assemblyGroups.values()], true)[0]
    const id = hit?.object.userData.assemblyId as TwinAssemblyId | undefined
    if (id) selectAssembly(id)
  })

  observer = new ResizeObserver(() => {
    if (!host.value || !renderer || !camera) return
    renderer.setSize(host.value.clientWidth, host.value.clientHeight, false)
    camera.aspect = host.value.clientWidth / host.value.clientHeight
    camera.updateProjectionMatrix()
  })
  observer.observe(host.value)
  selectAssembly(selectedId.value)

  const animate = (time: number) => {
    updateHealthMaterials(time)
    outline?.update()
    controls?.update()
    renderer?.render(scene!, camera!)
    frame = requestAnimationFrame(animate)
  }
  frame = requestAnimationFrame(animate)
})

watch(assemblies, () => updateHealthMaterials(), { deep: true })

onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  observer?.disconnect()
  controls?.dispose()
  renderer?.dispose()
  renderer?.domElement.remove()
  for (const materials of healthMaterials.values()) materials.forEach((material) => material.dispose())
})
</script>

<template>
  <article class="vehicle-twin panel">
    <header class="twin-heading">
      <div><span class="panel-kicker">装备结构 · 图纸驱动</span><h2>装甲车辆健康数字孪生</h2></div>
      <div class="twin-actions"><span class="mock-chip">{{ modelSource.kind === 'gltf' ? 'GLTF 模型' : 'CZB 图纸重建' }}</span><button type="button" @click="toggleExploded">{{ exploded ? '合拢总成' : '拆解总成' }}</button></div>
    </header>
    <div class="twin-workspace">
      <div class="twin-stage">
        <div ref="host" class="vehicle-3d-canvas"></div>
        <div class="viewer-guide">拖动旋转 · 滚轮缩放 · 点击总成</div>
        <div class="assembly-tabs" aria-label="车辆总成选择">
          <button v-for="item in assemblies" :key="item.id" type="button" :class="{ active: selectedId === item.id, [`status-${item.status}`]: true }" @click="selectAssembly(item.id)">
            <i></i><span>{{ item.name }}</span><strong>{{ item.score }}</strong>
          </button>
        </div>
      </div>
      <aside class="twin-inspector" :class="`inspector-${selectedAssembly.status}`">
        <div class="part-title"><div><span>已选择总成</span><h3>{{ selectedAssembly.name }}</h3></div><strong>{{ selectedAssembly.score }}<small>分</small></strong></div>
        <p>{{ selectedAssembly.description }}</p>
        <div class="part-tags"><span v-for="part in selectedAssembly.parts" :key="part">{{ part }}</span></div>
        <section><header><span>01</span><strong>状态监测</strong><RouterLink to="/monitoring">查看</RouterLink></header><p v-for="item in selectedAssembly.monitoring" :key="item">{{ item }}</p></section>
        <section><header><span>02</span><strong>状态诊断</strong><RouterLink to="/diagnosis">查看</RouterLink></header><p>{{ selectedAssembly.diagnosis?.conclusion ?? '暂无关联诊断' }}</p><small v-if="selectedAssembly.diagnosis">置信度 {{ Math.round(selectedAssembly.diagnosis.confidence * 100) }}%</small></section>
        <section><header><span>03</span><strong>风险预警</strong><RouterLink to="/alerts">查看</RouterLink></header><p>{{ selectedAssembly.alert?.title ?? '暂无关联预警' }}</p><small v-if="selectedAssembly.alert">{{ selectedAssembly.alert.level }} · {{ selectedAssembly.alert.status }}</small></section>
        <section><header><span>04</span><strong>维修工单</strong><RouterLink to="/maintenance">查看</RouterLink></header><p>{{ selectedAssembly.workOrder?.title ?? '暂无关联工单' }}</p><small v-if="selectedAssembly.workOrder">{{ selectedAssembly.workOrder.id }} · {{ selectedAssembly.workOrder.status }}</small></section>
      </aside>
    </div>
    <footer class="twin-footer"><span><i class="legend-good"></i>良好 <i class="legend-warn"></i>关注 <i class="legend-risk"></i>风险（闪烁）</span><span>模型接口：{{ modelSource.kind === 'gltf' ? modelSource.url : modelSource.drawingSet }} · 支持后续替换 GLTF</span></footer>
  </article>
</template>

<style scoped>
.vehicle-twin{margin-bottom:var(--section-gap);overflow:hidden}.twin-heading,.twin-actions,.part-title,.twin-inspector section header,.twin-footer{display:flex;align-items:center;justify-content:space-between}.twin-actions{gap:10px}.twin-actions button{border:1px solid var(--color-primary);border-radius:6px;padding:8px 12px;color:#fff;background:var(--color-primary);font-size:9px;font-weight:700;cursor:pointer}.twin-workspace{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(280px,.75fr);min-height:520px;border-top:1px solid var(--color-border)}.twin-stage{position:relative;min-width:0;background:var(--color-surface-muted)}.vehicle-3d-canvas{height:100%;min-height:520px}.vehicle-3d-canvas :deep(canvas){display:block;width:100%;height:100%}.viewer-guide{position:absolute;top:14px;left:16px;padding:7px 10px;border:1px solid var(--color-border);border-radius:999px;color:var(--color-text-soft);background:rgb(255 255 255 / 86%);font-size:8px;pointer-events:none}.assembly-tabs{position:absolute;left:16px;right:16px;bottom:16px;display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.assembly-tabs button{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:7px;padding:10px;border:1px solid rgb(255 255 255 / 52%);border-radius:7px;color:#2b3a4e;background:rgb(255 255 255 / 82%);backdrop-filter:blur(8px);font-size:9px;cursor:pointer}.assembly-tabs button.active{border-color:var(--color-primary);box-shadow:0 0 0 2px rgb(35 72 112 / 14%);background:#fff}.assembly-tabs i{width:7px;height:7px;border-radius:50%;background:var(--color-success)}.assembly-tabs .status-关注 i{background:var(--color-warning)}.assembly-tabs .status-风险 i{background:var(--color-danger);box-shadow:0 0 0 4px rgb(182 87 78 / 14%)}.assembly-tabs strong{font-size:13px}.twin-inspector{padding:20px;border-left:1px solid var(--color-border);background:#fff}.part-title span,.twin-inspector section header span{color:var(--color-text-soft);font-size:8px}.part-title h3{margin:4px 0 0;font-size:20px}.part-title>strong{font-size:32px;color:var(--color-primary)}.part-title small{font-size:9px}.twin-inspector>p{margin:12px 0;color:var(--color-text-soft);font-size:9px;line-height:1.6}.part-tags{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px}.part-tags span{padding:5px 7px;border-radius:4px;color:var(--color-primary);background:var(--color-surface-muted);font-size:8px}.twin-inspector section{padding:12px 0;border-top:1px solid var(--color-border)}.twin-inspector section header{justify-content:flex-start;gap:8px}.twin-inspector section header strong{font-size:10px}.twin-inspector section header a{margin-left:auto;color:var(--color-primary);font-size:8px;font-weight:700;text-decoration:none}.twin-inspector section p{margin:7px 0 3px;font-size:9px;line-height:1.45}.twin-inspector section small{color:var(--color-text-soft);font-size:8px}.inspector-风险{box-shadow:inset 3px 0 var(--color-danger)}.inspector-关注{box-shadow:inset 3px 0 var(--color-warning)}.twin-footer{padding:11px 18px;color:var(--color-text-soft);font-size:8px;border-top:1px solid var(--color-border)}.twin-footer i{display:inline-block;width:7px;height:7px;margin:0 5px 0 12px;border-radius:50%}.legend-good{background:var(--color-success)}.legend-warn{background:var(--color-warning)}.legend-risk{background:var(--color-danger)}@media(max-width:1100px){.twin-workspace{grid-template-columns:1fr}.twin-inspector{border-left:0;border-top:1px solid var(--color-border)}.assembly-tabs{grid-template-columns:repeat(2,1fr)}.twin-footer{align-items:flex-start;gap:6px;flex-direction:column}}
</style>
