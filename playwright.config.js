import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:5197'

export default defineConfig({
  testDir: './tests',
  use: {
    baseURL,
    channel: process.platform === 'win32' ? 'msedge' : undefined,
    timezoneId: 'Asia/Shanghai',
    locale: 'zh-CN',
    colorScheme: 'light'
  },
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 5197 --strictPort',
    url: baseURL
  }
})
