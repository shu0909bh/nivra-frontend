import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import process from 'node:process'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5181,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:' + (process.env.NIVRA_API_PORT || '8011'),
        changeOrigin: true,
      },
    },
  },
})
