import { defineConfig } from 'vite'

const target = 'https://suitemind-ai.maheshmohite6520.workers.dev'
export default defineConfig({
  server: {
    host: '127.0.0.1',
    cors: false,
    proxy: {
      '^/api/chat$': {
        target,
        changeOrigin: true,
        headers: { Origin: target }
      }
    }
  }
})
