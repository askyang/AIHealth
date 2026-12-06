import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// 根路径展示官网 landing 页；应用主页仍从 /index.html 进入
function landingAsRoot() {
  return {
    name: 'landing-as-root',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url === '/') req.url = '/landing.html'
        next()
      })
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [vue(), landingAsRoot()],
  server: {
    host: '127.0.0.1',
    port: 4173,
  },
  build: {
    rollupOptions: {
      input: {
        index: resolve(__dirname, 'index.html'),
        landing: resolve(__dirname, 'landing.html'),
      },
    },
  },
})
