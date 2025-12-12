<template>
  <div id="home">
    <!-- Vue 3 template goes here -->
    <h1>HomeView</h1>
  </div>
    <button @click="goAbout">關於</button>
    <button @click="goPhoto">照片</button>
    <router-view />
</template>

<script setup >
  import { useRoute, useRouter } from 'vue-router'

  const router = useRouter()

  const goPhoto =()=>{
    router.push({ name: '照片' })
  }

  const goAbout =()=>{
    router.push({ path: 'about' })
  }
</script>

<style scoped>
  /* Optional: leave empty for pure template */
</style>
