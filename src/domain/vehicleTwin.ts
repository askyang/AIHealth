import type { AiDecisionChain, SystemScore } from './aiAnalysis.ts'
import type { Alert, Diagnosis, WorkOrder } from './demo.ts'

export type TwinAssemblyId = 'hull' | 'turret' | 'weapon' | 'running'

export type VehicleModelSource =
  | { kind: 'procedural'; drawingSet: string }
  | { kind: 'gltf'; url: string }

export const defaultVehicleModelSource: VehicleModelSource = {
  kind: 'procedural',
  drawingSet: 'CZB 缩比坦克装配图',
}

export interface TwinAssembly {
  id: TwinAssemblyId
  name: string
  description: string
  vehicleId: string
  score: number
  status: SystemScore['status']
  systems: SystemScore[]
  parts: string[]
  monitoring: string[]
  diagnosis?: Diagnosis
  alert?: Alert
  workOrder?: WorkOrder
}

const assemblySeeds: Array<{
  id: TwinAssemblyId
  name: string
  description: string
  systemNames: string[]
  parts: string[]
  componentKeywords: string[]
}> = [
  { id: 'hull', name: '车体总成', description: '承载动力、电气及传动系统', systemNames: ['动力系统', '传动系统', '电气系统'], parts: ['上车体', '底盘', '动力舱'], componentKeywords: ['发动机', '变速箱', '蓄电池'] },
  { id: 'turret', name: '炮塔总成', description: '回转结构与液压执行机构', systemNames: ['液压系统', '电气系统'], parts: ['炮塔座圈', '炮塔壳体', '顶盖'], componentKeywords: ['液压泵', '蓄电池'] },
  { id: 'weapon', name: '火炮总成', description: '炮管、制退器与连接机构', systemNames: ['液压系统'], parts: ['炮管', '炮口制退器', '连接轴'], componentKeywords: ['液压泵'] },
  { id: 'running', name: '行走机构', description: '履带、主动轮与负重轮组', systemNames: ['行走系统', '传动系统'], parts: ['履带', '负重轮', '主动轮'], componentKeywords: ['负重轮轴承', '变速箱'] },
]

function includesAny(value: string, keywords: string[]) {
  return keywords.some((keyword) => value.includes(keyword))
}

export function buildTwinAssemblies(chain: AiDecisionChain): TwinAssembly[] {
  return assemblySeeds.map((seed, index) => {
    const systems = seed.systemNames
      .map((name) => chain.systemScores.find((item) => item.name === name))
      .filter((item): item is SystemScore => Boolean(item))
    const weakest = [...systems].sort((a, b) => a.score - b.score)[0]
    const diagnosis = chain.diagnoses.find((item) => includesAny(item.componentName, seed.componentKeywords))
      ?? chain.diagnoses[index % Math.max(chain.diagnoses.length, 1)]
    const alert = chain.alerts.find((item) => includesAny(item.title, seed.componentKeywords))
      ?? chain.alerts[index % Math.max(chain.alerts.length, 1)]
    const workOrder = chain.workOrders.find((item) => item.alertId === alert?.id)
      ?? chain.workOrders[index % Math.max(chain.workOrders.length, 1)]

    return {
      id: seed.id,
      name: seed.name,
      description: seed.description,
      vehicleId: chain.vehicle.id,
      score: weakest.score,
      status: weakest.status,
      systems,
      parts: seed.parts,
      monitoring: systems.map((item) => `${item.name} ${item.score} 分 · ${item.status}`),
      diagnosis,
      alert,
      workOrder,
    }
  })
}
