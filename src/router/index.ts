import { createRouter, createWebHistory } from 'vue-router'

import HomeView from '@/views/HomeView.vue'
import AboutView from './../../src/views/AboutView.vue'
import PhotoEditor from '@/views/PhotoEditor/PhotoEditor.vue'

const routes = [
  { path: '/', component: HomeView },
  { path: '/about', component: AboutView },
  { path: '/photo-editor', name:'照片', component: PhotoEditor },
]

const router = createRouter({
  
  history: createWebHistory(), // typical SPA mode
  routes
})

export default router
