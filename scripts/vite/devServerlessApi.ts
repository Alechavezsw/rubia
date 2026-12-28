import type { IncomingMessage, ServerResponse } from 'node:http'
import { loadEnv, type Plugin, type ViteDevServer } from 'vite'

/**
 * En `npm run dev` no hay funciones de Vercel. Este plugin sirve localmente algunas
 * rutas /api/* cargando el handler .ts con Vite (sin vercel dev), para probar los
 * agentes Claude. Solo desarrollo: no afecta el build.
 */
const LOCAL_ROUTES: Record<string, string> = {
  '/api/admin/usuarios-areas': '/api/admin/usuarios-areas.ts',
  '/api/agents/chat': '/api/agents/chat.ts',
  '/api/agents/confirm': '/api/agents/confirm.ts',
  '/api/agents/uso': '/api/agents/uso.ts',
  '/api/auth/staff-login': '/api/auth/staff-login.ts',
  '/api/auth/staff-session': '/api/auth/staff-session.ts',
  '/api/portal/login': '/api/portal/login.ts',
  '/api/portal/accion': '/api/portal/accion.ts',
  '/api/cafes': '/api/cafes.ts',
  '/api/concesionaria': '/api/concesionaria.ts',
  '/api/concesionaria-publico': '/api/concesionaria-publico.ts',
  '/api/ventas/crm': '/api/ventas/crm.ts'
}

const LOCAL_AI_ROUTES: Record<string, string> = {
  '/api/plotai/generate-content': '/api/plotai/generate-content.ts',
  '/api/plotai/chat-public': '/api/plotai/chat-public.ts',
  '/api/erp/extract-ticket': '/api/erp/extract-ticket.ts',
  '/api/rrhh/extract-certificado': '/api/rrhh/extract-certificado.ts',
  '/api/plotai/satisfaccion-entrega-informe': '/api/plotai/satisfaccion-entrega-informe.ts',
  '/api/plotai/asistencia-reloj': '/api/plotai/asistencia-reloj.ts'
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  for await (const c of req) chunks.push(c as Buffer)
  const raw = Buffer.concat(chunks).toString('utf8')
  if (!raw) return {}
  try {
    return JSON.parse(raw)
  } catch {
    return raw
  }
}

function adaptResponse(res: ServerResponse) {
  const r = res as ServerResponse & {
    status: (code: number) => typeof r
    json: (data: unknown) => void
    send: (data: unknown) => void
  }
  r.status = (code: number) => {
    res.statusCode = code
    return r
  }
  r.json = (data: unknown) => {
    if (!res.getHeader('Content-Type')) res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify(data))
  }
  r.send = (data: unknown) => {
    res.end(typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data))
  }
  return r
}

export function devServerlessApi(): Plugin {
  return {
    name: 'plotlab-dev-serverless-api',
    apply: 'serve',
    configureServer(server: ViteDevServer) {
      // Variables server-side (ANTHROPIC_API_KEY, SUPABASE_*, PLOT_LAB_STAFF_JWT_SECRET) desde .env*.
      const env = loadEnv(server.config.mode, server.config.root, '')
      for (const [k, v] of Object.entries(env)) if (process.env[k] === undefined) process.env[k] = v

      server.middlewares.use(async (req, res, next) => {
        const path = (req.url || '').split('?')[0]
        if (path === '/api/auth/staff-jwt-status') {
          // El original es CommonJS: misma lógica inline (activo solo si hay secreto configurado).
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ enabled: Boolean((process.env.PLOT_LAB_STAFF_JWT_SECRET || '').trim()) }))
          return
        }
        // Con clave Anthropic local, la IA de texto/lectura también corre acá; sin clave sigue el proxy a producción.
        const file = LOCAL_ROUTES[path] || (process.env.ANTHROPIC_API_KEY ? LOCAL_AI_ROUTES[path] : undefined)
        if (!file) return next()
        try {
          const mod = (await server.ssrLoadModule(file)) as { default: (req: unknown, res: unknown) => Promise<void> }
          const body = req.method === 'GET' || req.method === 'OPTIONS' ? undefined : await readBody(req)
          const url = new URL(req.url || '/', 'http://localhost')
          Object.assign(req, { body, query: Object.fromEntries(url.searchParams) })
          await mod.default(req, adaptResponse(res))
        } catch (err) {
          server.config.logger.error(`[dev-api] ${path}: ${err instanceof Error ? err.stack : String(err)}`)
          if (!res.headersSent) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Error' }))
          } else res.end()
        }
      })
    }
  }
}
