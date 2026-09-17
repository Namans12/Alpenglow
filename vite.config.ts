/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    // Explicit, not left to 'localhost' DNS resolution: on some Windows/Node
    // combinations that resolves to the IPv6 loopback (::1) only, so the
    // server never actually opens a socket on 127.0.0.1 — which is exactly
    // why Spotify's OAuth redirect (registered as http://127.0.0.1:5199/,
    // see .env.example) needs this to be reachable.
    host: '127.0.0.1',
    // Fixed here (not left to Vite's variable default / a CLI flag some
    // launch paths pass and others don't) so the address is identical no
    // matter how the dev server gets started — `npm run dev`, this tool, or
    // `npx vite` directly. Spotify's redirect_uri has to match exactly, so
    // "which port did it happen to pick this time" can't be a moving part.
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
