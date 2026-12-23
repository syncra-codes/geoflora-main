import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // The local API (server/.env PORT, 5050 by default).
    proxy: { '/api': 'http://localhost:5050' },
  },
})
