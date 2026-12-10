import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const appEnv = process.env.APP_ENV
const appBasePath = {
  test: '/stockpilot-test/',
  prod: '/stockpilot/',
}[appEnv] || '/'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: appBasePath,
  server: {
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
})
