import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // UI + haqiqiy backend integratsion testi (src/__tests__). Ishga tushirish: README "Test" bo'limi
  test: {
    environment: 'jsdom',
    globals: true,
    testTimeout: 30000,
    hookTimeout: 60000,
    include: ['src/__tests__/**/*.test.jsx'],
  },
})
