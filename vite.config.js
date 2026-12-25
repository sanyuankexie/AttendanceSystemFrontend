import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import vuetify from 'vite-plugin-vuetify'
import { fileURLToPath } from 'node:url'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'DEV_PROXY_')
  return {
    base: './',
    plugins: [vue(), vuetify({ autoImport: true })],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    // 预构建懒加载页面的自动导入组件，避免首次打开表单时开发服务器刷新页面。
    optimizeDeps: {
      include: [
        'vuetify/components/VFileInput', 'vuetify/components/VForm',
        'vuetify/components/VProgressCircular', 'vuetify/components/VSelect',
        'vuetify/components/VTable', 'vuetify/components/VTextarea'
      ]
    },
    server: {
      port: 8087,
      proxy: {
        '/api': {
          target: env.DEV_PROXY_TARGET || 'http://localhost:8088',
          changeOrigin: true,
          ws: true
        }
      }
    }
  }
})
