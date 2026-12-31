import { defineConfig, type Connect } from 'vite'
import react from '@vitejs/plugin-react'
import { barcodeHandler } from './api/barcode.js'
import duo from './api/duo.js'
import relay from './api/relay.js'

// Vercel serves each file in api/ by itself. This gives local dev and preview the same routes.
const routes: Record<string, (req: Connect.IncomingMessage, res: Parameters<Connect.NextHandleFunction>[1]) => Promise<void>> = {
  '/api/barcode': barcodeHandler, '/api/duo': duo, '/api/relay': relay,
}
const localApi: Connect.NextHandleFunction = (req, res, next) => {
  const route = routes[req.url?.split('?')[0] ?? '']
  if (route) void route(req, res)
  else next()
}

export default defineConfig({ plugins: [
  react(),
  {
    name: 'local-api',
    configureServer(server) { server.middlewares.use(localApi) },
    configurePreviewServer(server) { server.middlewares.use(localApi) },
  },
] })
