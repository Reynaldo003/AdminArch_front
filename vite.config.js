import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,              // permite acceder por 127.0.0.1, localhost, IP
    port: 5173,
    hmr: {
      protocol: 'ws',
      host: 'localhost',
      clientPort: 5173,
    },
    // Si usas OneDrive/WSL y el watch es inestable:
    // watch: { usePolling: true, interval: 300 },
  },
})
