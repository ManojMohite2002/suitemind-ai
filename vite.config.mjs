import { defineConfig } from 'vite'

const target = 'https://suitemind-ai.maheshmohite6520.workers.dev'
export default defineConfig({
  build: {
    rollupOptions: {
      input: {landing: "index.html",workspace:"workspace.html"},
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/acorn/')) return 'syntax-parser'
          if (id.includes('/node_modules/@lezer/')) return 'editor-grammar'
        },
        onlyExplicitManualChunks: true
      }
    }
  },
  preview: { port: 4174, strictPort: true },
  server: {
    port: 5174,
    strictPort: true,
    host: '127.0.0.1',
    cors: false,
    proxy: {
      '^/api/(chat|vault|status|metrics|feedback)$': {
        target,
        changeOrigin: true,
        headers: { Origin: target }
      }
    }
  }
})
