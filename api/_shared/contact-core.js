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
 * Dominios públicos del sitio: el del cliente y el del portafolio donde vive
 * la demo. Sirven aunque el `Host` del despliegue llegue reescrito por un
 * proxy; ALLOWED_ORIGINS (env) se suma a esta lista.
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

export async function postDiscord(webhookUrl, payload, fetchImpl = fetch) {
  const res = await fetchImpl(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    const err = new Error(`Discord webhook failed (${res.status})`)
    err.status = 502
    err.detail = detail.slice(0, 200)
    throw err
  }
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

export function clientIp(headers = {}) {
  const fwd = headers['x-forwarded-for'] || headers['X-Forwarded-For']
  if (fwd) return String(fwd).split(',')[0].trim() || 'unknown'
  return String(headers['x-real-ip'] || headers['X-Real-Ip'] || 'unknown')
}

/**
 * Origen permitido: mismo host del despliegue o allowlist explícita
 * (DEFAULT_ORIGINS + ALLOWED_ORIGINS). Sin cabecera Origin se deja pasar.
 */
export function isAllowedOrigin(origin, host, allow = []) {
  if (!origin) return true
  let parsed
  try {
    parsed = new URL(String(origin))
  } catch {
    return false
  }
  if (allow.some((a) => a === parsed.origin || a === parsed.host)) return true
  return Boolean(host) && parsed.host === host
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
