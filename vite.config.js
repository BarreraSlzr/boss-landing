import { defineConfig, loadEnv } from 'vite'
import {
  buildDiscordPayload,
  isHoneypotFilled,
  postDiscord,
  readJsonBody,
  validate,
} from './api/_shared/contact-core.js'

/**
 * Espejo de desarrollo de /api/contact: misma validación y mismo payload que
 * producción (api/_shared/contact-core.js), para que `vite` no diverja de
 * Vercel. Rate limit y chequeo de Origin viven solo en la función serverless.
 */
function contactApiPlugin(webhookUrl) {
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
        } catch {
          send(res, 502, { ok: false, error: 'No pudimos registrar tu solicitud' })
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    base: './',
    build: {
      assetsInlineLimit: 0,
      chunkSizeWarningLimit: 1600,
    },
    plugins: [contactApiPlugin(env.DISCORD_WEBHOOK_URL)],
  }
})
