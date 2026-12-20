import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import dotenv from 'dotenv'

function localVercelApiPlugin(): Plugin {
  return {
    name: 'local-vercel-api',
    configureServer(server) {
      // Load server-only env vars (.env.local / .env) into Node process.env for /api/* handlers
      dotenv.config({ path: '.env.local' })
      dotenv.config({ path: '.env' })

      server.middlewares.use(async (req, res, next) => {
        const pathname = req.url?.split('?')[0]
        if (pathname === '/api/chat') {
          const mod = await server.ssrLoadModule('/api/chat.ts')
          await mod.default(req, res)
          return
        }
        if (pathname === '/api/health') {
          const mod = await server.ssrLoadModule('/api/health.ts')
          await mod.default(req, res)
          return
        }
        next()
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localVercelApiPlugin()],
})
