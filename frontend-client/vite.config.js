import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
    plugins: [react()],
    // Fără fișiere inline (data:) — politica de securitate permite fonturi doar de pe domeniul nostru
    build: { assetsInlineLimit: 0 },
    server: {
        // În dezvoltare, cererile /api merg la serverul Express (npm run dev:api, portul 3000)
        proxy: {
            '/api': 'http://localhost:3000'
        }
    }
})
