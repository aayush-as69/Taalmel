import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: { modulePreload: false, assetsInlineLimit: 0 },
  test: {
    include: ['tests/ui/**/*.test.jsx'],
    environment: 'jsdom',
    maxWorkers: 2,
    testTimeout: 15000,
    restoreMocks: true,
  },
})
