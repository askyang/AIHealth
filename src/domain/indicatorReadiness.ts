export interface IndicatorReadiness {
  status: '样本不足'
  items: Array<{ name: string; ready: false; reason: string }>
}

const minimums = [
  { name: '故障诊断准确率', required: '每种典型故障不少于30例且不少于3种车型', count: (input: SampleCounts) => input.labeledFaultSamples },
  { name: '故障漏报率', required: '与诊断样本共用', count: (input: SampleCounts) => input.labeledFaultSamples },
  { name: '故障虚警率', required: '连续30天运行统计', count: (input: SampleCounts) => input.runtimeDays },
  { name: '故障定位精度', required: '与诊断样本共用并有实际更换部位', count: (input: SampleCounts) => input.confirmedReplacements },
  { name: '健康评估一致性', required: '不少于50台次且至少5名专业人员', count: (input: SampleCounts) => input.expertAssessments },
  { name: '剩余寿命预测精度', required: '不少于20例完整退化过程', count: (input: SampleCounts) => input.completeLifeCases },
  { name: '预警提前量', required: '不少于15例渐变故障回放', count: (input: SampleCounts) => input.leadTimeCases },
] as const

export interface SampleCounts {
  labeledFaultSamples: number
  runtimeDays: number
  confirmedReplacements: number
  expertAssessments: number
  completeLifeCases: number
  leadTimeCases: number
}

export function assessIndicatorReadiness(input: SampleCounts): IndicatorReadiness {
  return {
    status: '样本不足',
    items: minimums.map((item) => ({
      name: item.name,
      ready: false as const,
      reason: input && item.count(input) >= 0 ? `样本不足：${item.required}` : item.required,
    })),
  }
}

export function demoSampleCounts(): SampleCounts {
  return { labeledFaultSamples: 0, runtimeDays: 0, confirmedReplacements: 0, expertAssessments: 0, completeLifeCases: 0, leadTimeCases: 0 }
}
