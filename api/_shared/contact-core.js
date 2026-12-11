/**
 * Núcleo compartido del formulario de cotización.
 * Lo usan /api/contact (Vercel) y el middleware de desarrollo de vite.config.js,
 * para que validación, formato de payload y llamada a Discord no se dupliquen
 * ni diverjan entre dev y producción.
 */

export const MAX = {
  nombre: 120,
  empresa: 160,
  tel: 40,
  email: 160,
  tipo: 120,
  plazo: 80,
  notas: 2000,
  origen: 80,
}

/** Cuerpo máximo aceptado (un formulario real ronda 1–3 KB). */
export const MAX_BODY_BYTES = 8 * 1024

/** Campo trampa: invisible para personas; los bots lo rellenan. */
export const HONEYPOT_FIELD = 'b_url'

/**
 * Orígenes aceptados por defecto: los dominios públicos del cliente
 * (bossingenieria.com y www) y la demo del portafolio
 * (boss.internetfriends.xyz), que también envía el formulario. Es una sola
 * lista versionada en código: la demo no depende de ALLOWED_ORIGINS (env)
 * para funcionar. ALLOWED_ORIGINS se suma a esta lista para previews con
 * dominio propio y despliegues alternos. El rechazo de peticiones sin Origin,
 * con `Origin: null` o con un origen ajeno no cambia
 * (ver docs/DECISIONS_PENDING.md, D2).
 */
export const DEFAULT_ORIGINS = [
  'https://bossingenieria.com',
  'https://www.bossingenieria.com',
  'https://boss.internetfriends.xyz',
]

export function clip(value, n) {
  const s = String(value ?? '').trim()
  return s.length > n ? s.slice(0, n) : s
}

export function isHoneypotFilled(body) {
  return Boolean(clip(body?.[HONEYPOT_FIELD], 200))
}

export function validate(body) {
  const nombre = clip(body?.nombre, MAX.nombre)
  const tel = clip(body?.tel, MAX.tel)
  const email = clip(body?.email, MAX.email)
  if (nombre.length < 3) return { error: 'Necesitamos tu nombre', field: 'nombre' }
  if (tel.replace(/\D/g, '').length < 8) {
    return { error: 'Necesitamos un teléfono o WhatsApp', field: 'tel' }
  }
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return { error: 'Revisa el correo: parece incompleto', field: 'email' }
  }
  return {
    data: {
      nombre,
      empresa: clip(body?.empresa, MAX.empresa),
      tel,
      email,
      tipo: clip(body?.tipo, MAX.tipo) || 'No especificado',
      plazo: clip(body?.plazo, MAX.plazo) || 'No especificado',
      notas: clip(body?.notas, MAX.notas),
      origen: clip(body?.origen, MAX.origen) || 'landing-cotizacion',
    },
  }
}

function field(name, value, inline = true) {
  const v = String(value || '').trim()
  return { name, value: v || '—', inline }
}

export function buildDiscordPayload(data) {
  return {
    username: 'BOSS · Cotizaciones',
    embeds: [
      {
        title: 'Nueva solicitud de cotización',
        color: 0x63c6ff,
        fields: [
          field('Nombre', data.nombre),
          field('Empresa', data.empresa),
          field('WhatsApp / tel', data.tel),
          field('Correo', data.email),
          field('Tipo de proyecto', data.tipo, false),
          field('Plazo', data.plazo),
          field('Requerimiento', data.notas || 'Sin detalle', false),
          field('Origen', data.origen),
        ],
        timestamp: new Date().toISOString(),
        footer: { text: 'bossingenieria.com' },
      },
    ],
  }
}

/** Tiempo máximo que esperamos a Discord antes de responder 504. */
export const DISCORD_TIMEOUT_MS = 8000

function discordError(cause, status, code, message) {
  const err = new Error(message)
  err.status = status
  err.code = code
  if (cause) err.cause = cause
  return err
}

export async function postDiscord(webhookUrl, payload, fetchImpl = fetch, { timeoutMs = DISCORD_TIMEOUT_MS } = {}) {
  let res
  try {
    res = await fetchImpl(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      // Si Discord no contesta, cortamos nosotros: una función serverless
      // colgada nunca responde y el formulario se queda esperando.
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch (cause) {
    if (cause?.name === 'TimeoutError' || cause?.name === 'AbortError') {
      throw discordError(cause, 504, 'TIMEOUT', 'Discord webhook timed out')
    }
    throw discordError(cause, 502, 'NETWORK', 'Discord webhook unavailable')
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    const err = discordError(null, 502, 'HTTP', `Discord webhook failed (${res.status})`)
    err.detail = detail.slice(0, 200)
    throw err
  }
}

/**
 * Traduce un fallo de postDiscord a la respuesta HTTP del endpoint:
 * 504 si Discord no contestó a tiempo, 502 para cualquier otro fallo.
 */
export function describeDiscordFailure(error) {
  if (error?.code === 'TIMEOUT') {
    return {
      status: 504,
      error: 'El servicio de contacto tardó demasiado. Intenta de nuevo en unos minutos.',
    }
  }
  return { status: 502, error: 'No pudimos registrar tu solicitud' }
}

function parseRaw(raw) {
  if (!raw) return {}
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) {
    const err = new Error('payload too large')
    err.code = 'TOO_LARGE'
    throw err
  }
  try {
    return JSON.parse(raw)
  } catch {
    const err = new Error('invalid json')
    err.code = 'INVALID_JSON'
    throw err
  }
}

/** Lee el cuerpo JSON venga ya parseado (Vercel) o como stream (dev). */
export function readJsonBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return Promise.resolve(parseRaw(JSON.stringify(req.body)))
  }
  if (typeof req.body === 'string' || Buffer.isBuffer(req.body)) {
    try {
      return Promise.resolve(parseRaw(String(req.body)))
    } catch (e) {
      return Promise.reject(e)
    }
  }
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let settled = false
    const fail = (code) => {
      if (settled) return
      settled = true
      const err = new Error(code === 'TOO_LARGE' ? 'payload too large' : 'invalid json')
      err.code = code
      reject(err)
    }
    req.on('data', (chunk) => {
      if (settled) return
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += buf.length
      if (size > MAX_BODY_BYTES) {
        fail('TOO_LARGE')
        return
      }
      chunks.push(buf)
    })
    req.on('end', () => {
      if (settled) return
      settled = true
      try {
        resolve(parseRaw(Buffer.concat(chunks).toString('utf8')))
      } catch (e) {
        reject(e)
      }
    })
    req.on('error', () => fail('INVALID_JSON'))
  })
}

/** Cabeceras que Vercel fija y que el cliente no puede falsificar. */
const TRUSTED_IP_HEADERS = ['x-real-ip', 'x-vercel-forwarded-for']

function headerValue(headers, name) {
  if (!headers) return ''
  const direct = headers[name]
  if (direct != null && direct !== '') return String(direct)
  const canonical = name
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('-')
  const alt = headers[canonical]
  return alt != null ? String(alt) : ''
}

/** Último salto de una lista de IPs: el que agregó el proxy más cercano. */
function lastHop(value) {
  const parts = String(value || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
  return parts.length ? parts[parts.length - 1] : ''
}

/**
 * IP para el rate limit. El primer valor de X-Forwarded-For lo controla el
 * cliente, así que no se usa: mandan x-real-ip / x-vercel-forwarded-for (Vercel
 * los fija y no se pueden falsificar) y, como último recurso, el ÚLTIMO salto
 * de XFF (el que agregó el proxy de confianza más cercano). Sin IP confiable
 * la clave es 'unknown': un bucket compartido, deliberadamente conservador.
 *
 * Nota: el limitador sigue siendo en memoria por instancia (no distribuido);
 * ver docs/DECISIONS_PENDING.md.
 */
export function clientIp(headers = {}) {
  for (const name of TRUSTED_IP_HEADERS) {
    const ip = lastHop(headerValue(headers, name))
    if (ip) return ip
  }
  return lastHop(headerValue(headers, 'x-forwarded-for')) || 'unknown'
}

/**
 * Origen permitido: allowlist explícita (DEFAULT_ORIGINS + ALLOWED_ORIGINS).
 * Sin cabecera Origin, con `Origin: null` o con una URL malformada se rechaza:
 * el formulario siempre es same-origin y manda Origin.
 *
 * `allowSameHost` acepta además el host del despliegue; úsalo SOLO fuera de
 * producción (previews y middleware de dev). En producción la allowlist es la
 * única fuente de verdad.
 */
export function isAllowedOrigin(origin, host, allow = [], { allowSameHost = false } = {}) {
  if (typeof origin !== 'string') return false
  const raw = origin.trim()
  if (!raw || raw === 'null') return false
  let parsed
  try {
    parsed = new URL(raw)
  } catch {
    return false
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false
  const candidateOrigin = parsed.origin
  const candidateHost = parsed.host.toLowerCase()
  const allowed = allow.some((entry) => {
    const value = String(entry ?? '').trim().replace(/\/+$/, '')
    if (!value) return false
    return value.toLowerCase() === candidateOrigin.toLowerCase() || value.toLowerCase() === candidateHost
  })
  if (allowed) return true
  if (!allowSameHost) return false
  return Boolean(host) && String(host).trim().toLowerCase() === candidateHost
}

/**
 * Límite de peticiones en memoria. En serverless es por instancia: frena
 * ráfagas y scripts simples, no sustituye a un limitador distribuido.
 */
export function createRateLimiter({ windowMs = 10 * 60 * 1000, max = 5, maxEntries = 5000 } = {}) {
  const hits = new Map()
  return function take(key, now = Date.now()) {
    if (hits.size > maxEntries) {
      for (const [k, v] of hits) if (now - v.start > windowMs) hits.delete(k)
      if (hits.size > maxEntries) hits.clear()
    }
    const entry = hits.get(key)
    if (!entry || now - entry.start > windowMs) {
      hits.set(key, { start: now, count: 1 })
      return { ok: true, remaining: max - 1, retryAfter: 0 }
    }
    entry.count += 1
    if (entry.count > max) {
      return { ok: false, remaining: 0, retryAfter: Math.ceil((entry.start + windowMs - now) / 1000) }
    }
    return { ok: true, remaining: max - entry.count, retryAfter: 0 }
  }
}
