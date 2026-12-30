import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// base './' sayesinde hem Vercel'de hem GitHub Pages alt klasöründe çalışır.
export default defineConfig({ base: './', plugins: [react()], build: { target: 'es2020', chunkSizeWarningLimit: 1500 } })
