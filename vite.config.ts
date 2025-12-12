import { fileURLToPath, URL } from 'node:url'
import path from 'node:path'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

export default defineConfig({
  plugins: [
    vue(),
    vueDevTools(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      
    },
    //  alias: [
    //     // webpack path resolve to vitejs
    //     {
    //       find: /^~(.*)$/,
    //       replacement: '$1',
    //     },
    //     {
    //       find: '@/',
    //       replacement: `${path.resolve(__dirname, 'src')}/`,
    //     },
    //     {
    //       find: '@',
    //       replacement: path.resolve(__dirname, '/src'),
    //     },
    //     {
    //       find: '@img',
    //       replacement: path.resolve(__dirname, 'public/img'),
    //     },
    //     {
    //       find: '@logo',
    //       replacement: path.resolve(__dirname, 'public/img/logo'),
    //     },
    //     {
    //       find: '@js',
    //       replacement: path.resolve(__dirname, 'public/js'),
    //     },
    //   ],
    //   extensions: ['.ts', '.mjs', '.js', '.jsx', '.tsx', '.json', '.vue', '.scss'],
  },
  server: {
    port: 23321,
  },
})
