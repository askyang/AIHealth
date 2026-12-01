<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

import type { EngineTwinState } from '../domain/engineTwin'

const props = defineProps<{ state: EngineTwinState }>()
const host = ref<HTMLElement>()
const selectedPart = ref('曲轴连杆机构')
const exploded = ref(false)
const cutaway = ref(true)
const paused = ref(false)
let renderer: THREE.WebGLRenderer | undefined
let scene: THREE.Scene | undefined
let camera: THREE.PerspectiveCamera | undefined
let controls: OrbitControls | undefined
let observer: ResizeObserver | undefined
let frame = 0
let phase = 0
let previousTime = 0
const pistons: THREE.Mesh[] = []
const rods: THREE.Mesh[] = []
const valves: THREE.Mesh[] = []
const movingShafts: THREE.Object3D[] = []
const shells: THREE.MeshStandardMaterial[] = []
const groups = new Map<string, THREE.Group>()

const partDescriptions: Record<string, string> = {
  缸体与缸盖: '承载四缸燃烧室、冷却水套与配气机构，当前温度由机油温度和负荷共同校核。',
  曲轴连杆机构: '将活塞往复运动转为曲轴旋转，动画速度随当前转速变化。',
  配气机构: '进排气门按四冲程相位开启，便于观察配气正时关系。',
  润滑系统: '机油泵、主油道和滤清器共同维持轴瓦润滑，压力低时进入关注状态。',
}

function material(color: number, metalness = 0.72, roughness = 0.35, transparent = false) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, transparent, opacity: transparent ? 0.34 : 1 })
}

function addMesh(group: THREE.Group, geometry: THREE.BufferGeometry, mat: THREE.Material, pos: [number, number, number], rotation: [number, number, number] = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, mat)
  mesh.position.set(...pos)
  mesh.rotation.set(...rotation)
  mesh.castShadow = true
  mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}

function buildEngine() {
  if (!scene) return
  const block = new THREE.Group()
  groups.set('缸体与缸盖', block)
  const blockMaterial = material(0x455a4a, 0.58, 0.5, true)
  shells.push(blockMaterial)
  addMesh(block, new THREE.BoxGeometry(4.25, 1.65, 1.9), blockMaterial, [0, 1.9, 0])
  addMesh(block, new THREE.BoxGeometry(4.45, 0.58, 2.04), material(0x718071, 0.55, 0.42), [0, 2.98, 0])
  addMesh(block, new THREE.BoxGeometry(4.12, 0.34, 1.86), material(0x222b26, 0.4, 0.72), [0, 3.48, 0])
  addMesh(block, new THREE.BoxGeometry(4.5, 0.48, 2.1), material(0x303a34, 0.45, 0.66), [0, 0.83, 0])

  const crank = new THREE.Group()
  groups.set('曲轴连杆机构', crank)
  const shaft = addMesh(crank, new THREE.CylinderGeometry(0.16, 0.16, 5.2, 24), material(0xb4b8ad, 0.92, 0.18), [0, 1.12, 0], [0, 0, Math.PI / 2])
  movingShafts.push(shaft)
  for (let index = 0; index < 4; index += 1) {
    const x = -1.5 + index
    addMesh(crank, new THREE.CylinderGeometry(0.38, 0.38, 0.16, 24), material(0x8e938b, 0.9, 0.2), [x, 1.12, 0], [0, Math.PI / 2, 0])
    const rod = addMesh(crank, new THREE.BoxGeometry(0.18, 1.05, 0.18), material(0xb6aa89, 0.82, 0.25), [x, 1.68, 0])
    const piston = addMesh(crank, new THREE.CylinderGeometry(0.34, 0.34, 0.48, 24), material(0xc3c6be, 0.78, 0.24), [x, 2.25, 0])
    rods.push(rod)
    pistons.push(piston)
  }
  const flywheel = addMesh(crank, new THREE.CylinderGeometry(0.78, 0.78, 0.28, 40), material(0x656b65, 0.9, 0.27), [2.5, 1.12, 0], [0, 0, Math.PI / 2])
  movingShafts.push(flywheel)

  const valveGroup = new THREE.Group()
  groups.set('配气机构', valveGroup)
  const camshaft = addMesh(valveGroup, new THREE.CylinderGeometry(0.11, 0.11, 4.6, 20), material(0x9ea39c, 0.9, 0.22), [0, 3.2, 0], [0, 0, Math.PI / 2])
  movingShafts.push(camshaft)
  for (let index = 0; index < 8; index += 1) {
    valves.push(addMesh(valveGroup, new THREE.CylinderGeometry(0.07, 0.11, 0.48, 14), material(index % 2 ? 0xa16a45 : 0x83939c, 0.8, 0.3), [-1.75 + index * 0.5, 2.88, index % 2 ? -0.5 : 0.5]))
  }

  const lubrication = new THREE.Group()
  groups.set('润滑系统', lubrication)
  addMesh(lubrication, new THREE.CylinderGeometry(0.3, 0.3, 0.72, 24), material(0xb18a42, 0.68, 0.35), [-2.45, 1.35, 0.65], [0, 0, Math.PI / 2])
  addMesh(lubrication, new THREE.TorusGeometry(1.05, 0.055, 10, 48), material(0xb58b3e, 0.5, 0.4), [0, 2.05, -1.04], [Math.PI / 2, 0, 0])
  scene.add(block, crank, valveGroup, lubrication)
}

function applyModes() {
  for (const material of shells) material.opacity = cutaway.value ? 0.28 : 0.92
  const offsets: Record<string, THREE.Vector3> = {
    缸体与缸盖: new THREE.Vector3(0, exploded.value ? 1.15 : 0, 0),
    曲轴连杆机构: new THREE.Vector3(0, exploded.value ? -0.42 : 0, 0),
    配气机构: new THREE.Vector3(0, exploded.value ? 1.7 : 0, 0),
    润滑系统: new THREE.Vector3(exploded.value ? -1.15 : 0, 0, exploded.value ? 0.8 : 0),
  }
  for (const [name, group] of groups) group.position.copy(offsets[name])
}

watch([exploded, cutaway], applyModes)

onMounted(() => {
  if (!host.value) return
  scene = new THREE.Scene()
  scene.background = new THREE.Color(0xe7ebe3)
  scene.fog = new THREE.Fog(0xe7ebe3, 12, 24)
  camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100)
  camera.position.set(7.2, 5.3, 7.8)
  renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.shadowMap.enabled = true
  host.value.appendChild(renderer.domElement)
  scene.add(new THREE.HemisphereLight(0xffffff, 0x344039, 2.6))
  const key = new THREE.DirectionalLight(0xfff8e8, 3.5)
  key.position.set(5, 9, 6)
  key.castShadow = true
  scene.add(key)
  buildEngine()
  const ground = new THREE.Mesh(new THREE.CircleGeometry(6.2, 64), material(0xcbd2c6, 0.05, 0.95))
  ground.rotation.x = -Math.PI / 2
  ground.position.y = 0.55
  ground.receiveShadow = true
  scene.add(ground)
  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.target.set(0, 2, 0)
  controls.minDistance = 5.5
  controls.maxDistance = 14
  controls.maxPolarAngle = Math.PI / 2.05
  observer = new ResizeObserver(() => {
    if (!host.value || !renderer || !camera) return
    renderer.setSize(host.value.clientWidth, host.value.clientHeight, false)
    camera.aspect = host.value.clientWidth / host.value.clientHeight
    camera.updateProjectionMatrix()
  })
  observer.observe(host.value)
  const animate = (time: number) => {
    const dt = Math.min(0.05, (time - previousTime) / 1000 || 0)
    previousTime = time
    if (!paused.value) phase += dt * props.state.rpm / 60 * Math.PI * 2 * 0.08
    pistons.forEach((piston, index) => {
      const offset = Math.sin(phase + index * Math.PI) * 0.3
      piston.position.y = 2.25 + offset
      rods[index].position.y = 1.68 + offset * 0.5
      rods[index].rotation.z = Math.sin(phase + index * Math.PI) * 0.1
    })
    valves.forEach((valve, index) => { valve.position.y = 2.88 - Math.max(0, Math.sin(phase / 2 + index * Math.PI / 2)) * 0.12 })
    movingShafts.forEach((shaft, index) => { shaft.rotation.x = index === 2 ? -phase / 2 : phase })
    controls?.update()
    renderer?.render(scene!, camera!)
    frame = requestAnimationFrame(animate)
  }
  frame = requestAnimationFrame(animate)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  observer?.disconnect()
  controls?.dispose()
  renderer?.dispose()
  renderer?.domElement.remove()
  scene?.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose()
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach((item) => item.dispose())
    }
  })
})
</script>

<template>
  <article class="panel engine-twin">
    <header><div><span class="panel-kicker">动力系统数字孪生</span><h2>四缸柴油发动机运行剖视</h2></div><span :class="`engine-status status-${state.status}`"><i></i>{{ state.status }} · {{ state.statusText }}</span></header>
    <div class="engine-workspace">
      <div class="engine-stage">
        <div ref="host" class="engine-canvas"></div>
        <div class="engine-readout"><strong>{{ state.powerKw }}</strong><span>kW<br>当前功率</span></div>
        <div class="engine-toolbar"><button type="button" :class="{ active: cutaway }" @click="cutaway = !cutaway">{{ cutaway ? '关闭剖切' : '打开剖切' }}</button><button type="button" :class="{ active: exploded }" @click="exploded = !exploded">{{ exploded ? '合拢机构' : '拆解机构' }}</button><button type="button" :class="{ active: paused }" @click="paused = !paused">{{ paused ? '继续运行' : '暂停运行' }}</button></div>
        <small class="engine-guide">拖动旋转 · 滚轮缩放 · 运动速度随转速变化</small>
      </div>
      <aside class="engine-inspector">
        <div class="engine-metrics"><div><span>曲轴转速</span><strong>{{ state.rpm }}<small>r/min</small></strong></div><div><span>输出扭矩</span><strong>{{ state.torqueNm }}<small>N·m</small></strong></div><div><span>机油温度</span><strong>{{ state.oilTemperature }}<small>℃</small></strong></div><div><span>润滑压力</span><strong>{{ state.oilPressure }}<small>MPa</small></strong></div></div>
        <div class="engine-parts"><button v-for="(_, name) in partDescriptions" :key="name" type="button" :class="{ active: selectedPart === name }" @click="selectedPart = name">{{ name }}<span>›</span></button></div>
        <div class="engine-part-detail"><span>当前部件</span><h3>{{ selectedPart }}</h3><p>{{ partDescriptions[selectedPart] }}</p></div>
        <nav class="engine-links" aria-label="发动机关联业务"><RouterLink to="/assessment">健康评估</RouterLink><RouterLink to="/diagnosis">故障诊断</RouterLink><RouterLink to="/maintenance">维修工单</RouterLink></nav>
      </aside>
    </div>
  </article>
</template>
