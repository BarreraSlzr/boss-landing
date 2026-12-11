import { defineConfig, loadEnv } from 'vite'
import {
  buildDiscordPayload,
  describeDiscordFailure,
  isAllowedOrigin,
  isHoneypotFilled,
  postDiscord,
  readJsonBody,
  validate,
} from './api/_shared/contact-core.js'

/**
 * Espejo de desarrollo de /api/contact: misma validación, payload, chequeo de
 * Origin y timeouts que producción (api/_shared/contact-core.js), para que
 * `vite` no diverja de Vercel. El rate limit sigue viviendo solo en la función
 * serverless.
 */
function contactApiPlugin({ webhookUrl, allowedOrigins = [] }) {
  const send = (res, status, payload, headers = {}) => {
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json')
    for (const [k, v] of Object.entries(headers)) res.setHeader(k, v)
    res.end(JSON.stringify(payload))
  }

  return {
    name: 'boss-contact-api',
    configureServer(server) {
      server.middlewares.use('/api/contact', async (req, res, next) => {
        if (req.method === 'OPTIONS') {
          res.statusCode = 204
          res.setHeader('Allow', 'POST, OPTIONS')
          res.end()
          return
        }
        if (req.method !== 'POST') {
          send(res, 405, { ok: false, error: 'Method not allowed' }, { Allow: 'POST, OPTIONS' })
          return
        }
        if (!webhookUrl) {
          send(res, 503, { ok: false, error: 'Contacto temporalmente no disponible' })
          return
        }

        // En dev el host es localhost:5173 (o el que use vite): la regla de
        // mismo host cubre el formulario local sin abrir la puerta al resto.
        if (!isAllowedOrigin(req.headers.origin, req.headers.host, allowedOrigins, { allowSameHost: true })) {
          send(res, 403, { ok: false, error: 'Origen no permitido' })
          return
        }

        let body
        try {
          body = await readJsonBody(req)
        } catch (e) {
          if (e.code === 'TOO_LARGE') send(res, 413, { ok: false, error: 'Solicitud demasiado grande' })
          else send(res, 400, { ok: false, error: 'JSON inválido' })
          return
        }

        if (isHoneypotFilled(body)) {
          send(res, 200, { ok: true })
          return
        }

        const checked = validate(body)
        if (checked.error) {
          send(res, 400, { ok: false, error: checked.error, field: checked.field })
          return
        }

        try {
          await postDiscord(webhookUrl, buildDiscordPayload(checked.data))
          send(res, 200, { ok: true })
        } catch (e) {
          const failure = describeDiscordFailure(e)
          send(res, failure.status, { ok: false, error: failure.error })
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const allowedOrigins = String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  return {
    base: './',
    build: {
      assetsInlineLimit: 0,
      chunkSizeWarningLimit: 1600,
    },
    plugins: [contactApiPlugin({ webhookUrl: env.DISCORD_WEBHOOK_URL, allowedOrigins })],
  }
})
