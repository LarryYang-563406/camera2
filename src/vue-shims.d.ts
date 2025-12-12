declare module '*.vue' {
  import { DefineComponent } from 'vue'
  const component: DefineComponent<{}, {}, any>
  export default component
}

// 讓TypeScript認識 .vue 模組
// 用VUE 建立TS專案應會產生 (但這次沒有)
