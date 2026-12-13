/**
 * POST /api/contact — registra una cotización vía Discord webhook.
 * El secreto vive solo en DISCORD_WEBHOOK_URL (Vercel / .env.local).
 *
 * Blindajes: límite de cuerpo, honeypot, rate limit por IP real (detrás de
 * Vercel) y validación de Origin (allowlist del sitio + ALLOWED_ORIGINS) para
 * que el endpoint no sirva de relay de spam.
 */
import {
  buildDiscordPayload,
  clientIp,
  createRateLimiter,
  DEFAULT_ORIGINS,
  describeDiscordFailure,
  isAllowedOrigin,
  isHoneypotFilled,
  postDiscord,
  readJsonBody,
  validate,
} from './_shared/contact-core.js'

// En serverless el contador es por instancia: frena ráfagas, no es un WAF.
const limit = createRateLimiter({ windowMs: 10 * 60 * 1000, max: 5 })
const allowedOrigins = [
  ...DEFAULT_ORIGINS,
  ...String(process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
]

function fail(res, status, error, extra) {
  res.status(status).json({ ok: false, error, ...extra })
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')

  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS')
    res.status(204).end()
    return
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS')
    fail(res, 405, 'Method not allowed')
    return
  }

  const webhookUrl = process.env.DISCORD_WEBHOOK_URL
  if (!webhookUrl) {
    fail(res, 503, 'Contacto temporalmente no disponible')
    return
  }

  const headers = req.headers || {}
  // En producción la allowlist es la única fuente de verdad. Previews y
  // `vercel dev` corren en hosts distintos: ahí aceptamos además el mismo host
  // del despliegue para no romper el formulario de la propia URL de preview.
  const allowSameHost = process.env.VERCEL_ENV !== 'production'
  if (!isAllowedOrigin(headers.origin, headers.host, allowedOrigins, { allowSameHost })) {
    fail(res, 403, 'Origen no permitido')
    return
  }

  let body
  try {
    body = await readJsonBody(req)
  } catch (e) {
    if (e.code === 'TOO_LARGE') fail(res, 413, 'Solicitud demasiado grande')
    else fail(res, 400, 'JSON inválido')
    return
  }

  // Campo trampa relleno: respondemos ok para no dar pistas al bot.
  if (isHoneypotFilled(body)) {
    res.status(200).json({ ok: true })
    return
  }

  const checked = validate(body)
  if (checked.error) {
    fail(res, 400, checked.error, { field: checked.field })
    return
  }

  // solo las solicitudes válidas gastan cuota (las que llegan a Discord)
  const gate = limit(clientIp(headers))
  if (!gate.ok) {
    res.setHeader('Retry-After', String(gate.retryAfter))
    fail(res, 429, 'Recibimos varias solicitudes seguidas. Intenta de nuevo en unos minutos.')
    return
  }

  try {
    await postDiscord(webhookUrl, buildDiscordPayload(checked.data))
    res.status(200).json({ ok: true })
  } catch (e) {
    const failure = describeDiscordFailure(e)
    fail(res, failure.status, failure.error)
  }
}
