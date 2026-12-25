import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  test: { environment: 'node', testTimeout: 60000 }, // whole-game bot runs are slow when files run in parallel
})
