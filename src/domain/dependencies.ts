export interface RuntimeDependency {
  name: string
  version: string
  license: string
  domesticReady: false
}

export const runtimeDependencies: RuntimeDependency[] = [
  { name: 'Vue', version: '3.5.46', license: 'MIT', domesticReady: false },
  { name: 'Vue Router', version: '5.6.0', license: 'MIT', domesticReady: false },
  { name: 'Pinia', version: '4.1.0', license: 'MIT', domesticReady: false },
  { name: 'Vite', version: '8.4.0', license: 'MIT', domesticReady: false },
  { name: 'TypeScript', version: '6.0.3', license: 'Apache-2.0', domesticReady: false },
  { name: 'Three.js', version: '0.187.0', license: 'MIT', domesticReady: false },
]

export const domesticAdaptationNote = '当前依赖未完成国产化适配，不能作为表8第18项达标证据。'
