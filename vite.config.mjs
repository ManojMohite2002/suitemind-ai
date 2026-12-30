import { defineConfig } from 'vite'

const target = 'https://suitemind-ai.maheshmohite6520.workers.dev'
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/acorn/')) return 'syntax-parser'
          if (id.includes('/node_modules/@lezer/')) return 'editor-grammar'
        },
        onlyExplicitManualChunks: true
      }
    }
  },
  server: {
    host: '127.0.0.1',
    cors: false,
    proxy: {
      '^/api/(chat|vault)$': {
        target,
        changeOrigin: true,
        headers: { Origin: target }
      }
    }
  }
})
