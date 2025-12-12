import { createApp } from 'vue'
import { createPinia } from 'pinia'
// import { useRouter, useRoute } from 'vue-router'
import router from './router/index.ts'


import App from './App.vue'

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.mount('#app')


