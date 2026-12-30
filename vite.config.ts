/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    // Bind IPv4 explicitly: 'localhost' can resolve to ::1 only on some Windows/Node
    // setups. Browsers still reach this through http://localhost:5199, which is the
    // address to use (YouTube blocks many tracks on a bare IP, see src/main.tsx).
    host: '127.0.0.1',
    // Fixed so saved preferences, which are per address, survive restarts.
    port: 5199,
    strictPort: true,
  },
  test: {
    environment: 'jsdom',
    // Testing Library auto-cleanup needs a global afterEach
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
  },
})
