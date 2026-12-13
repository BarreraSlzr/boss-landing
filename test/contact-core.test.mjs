// Pruebas del núcleo compartido del formulario y del endpoint /api/contact.
// Runner: node:test (sin dependencias nuevas). Ejecuta: pnpm test.

import test from 'node:test'
import assert from 'node:assert/strict'

import {
  DEFAULT_ORIGINS,
  DISCORD_TIMEOUT_MS,
  clientIp,
  createRateLimiter,
  describeDiscordFailure,
  isAllowedOrigin,
  postDiscord,
} from '../api/_shared/contact-core.js'

// api/contact.js lee la allowlist al importarse: fijamos el entorno de prueba
// antes del import dinámico. Nunca se llama a Discord real (fetch se stubea o
// el Origin se rechaza antes).
process.env.DISCORD_WEBHOOK_URL = 'https://hooks.invalid/int-78-test'
process.env.ALLOWED_ORIGINS = 'https://demo.example'
process.env.VERCEL_ENV = 'production'
const { default: contactHandler } = await import('../api/contact.js')

const ALLOW = DEFAULT_ORIGINS

function mockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: undefined,
    setHeader(name, value) {
      this.headers[String(name).toLowerCase()] = value
    },
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
    end() {
      return this
    },
  }
}

function mockReq({ method = 'POST', headers = {}, body = {} } = {}) {
  return { method, headers, body }
}

async function callContact({ headers = {}, body = {} } = {}) {
  const res = mockRes()
  const req = mockReq({ headers: { host: 'bossingenieria.com', ...headers }, body })
  await contactHandler(req, res)
  return res
}

function withFetch(fake, fn) {
  const original = globalThis.fetch
  globalThis.fetch = fake
  return fn().finally(() => {
    globalThis.fetch = original
  })
}

// ---------- Origin ----------

test('DEFAULT_ORIGINS: dominios del cliente y la demo del portafolio', () => {
  assert.deepEqual(DEFAULT_ORIGINS, [
    'https://bossingenieria.com',
    'https://www.bossingenieria.com',
    'https://boss.internetfriends.xyz',
  ])
  assert.ok(DEFAULT_ORIGINS.includes('https://boss.internetfriends.xyz'))
})

test('isAllowedOrigin: sin Origin, null, malformado o esquema raro se rechaza', () => {
  for (const origin of [undefined, null, '', '   ', 'null', 'no-es-una-url', 'ftp://bossingenieria.com']) {
    assert.equal(isAllowedOrigin(origin, 'bossingenieria.com', ALLOW), false, String(origin))
  }
})

test('isAllowedOrigin: dominios del cliente y demo pasan; un origen ajeno no', () => {
  assert.equal(isAllowedOrigin('https://bossingenieria.com', 'x', ALLOW), true)
  assert.equal(isAllowedOrigin('https://www.bossingenieria.com', 'x', ALLOW), true)
  assert.equal(isAllowedOrigin('https://boss.internetfriends.xyz', 'x', ALLOW), true)
  assert.equal(isAllowedOrigin('https://evil.example', 'x', ALLOW), false)
})

test('isAllowedOrigin: tolera entradas con barra final o solo host', () => {
  assert.equal(isAllowedOrigin('https://demo.example', 'x', ['https://demo.example/']), true)
  assert.equal(isAllowedOrigin('https://demo.example', 'x', ['demo.example']), true)
})

test('isAllowedOrigin: mismo host solo cuando allowSameHost (previews/dev)', () => {
  const origin = 'https://preview-abc.vercel.app'
  assert.equal(isAllowedOrigin(origin, 'preview-abc.vercel.app', ALLOW), false)
  assert.equal(isAllowedOrigin(origin, 'preview-abc.vercel.app', ALLOW, { allowSameHost: true }), true)
  assert.equal(isAllowedOrigin(origin, 'otro-host.vercel.app', ALLOW, { allowSameHost: true }), false)
})

test('POST /api/contact: sin Origin -> 403', async () => {
  process.env.VERCEL_ENV = 'production'
  const res = await callContact({ headers: { origin: undefined } })
  assert.equal(res.statusCode, 403)
  assert.equal(res.body.ok, false)
})

test('POST /api/contact: Origin ajeno -> 403', async () => {
  process.env.VERCEL_ENV = 'production'
  const res = await callContact({ headers: { origin: 'https://evil.example' } })
  assert.equal(res.statusCode, 403)
})

test('POST /api/contact: Origin null -> 403', async () => {
  process.env.VERCEL_ENV = 'production'
  const res = await callContact({ headers: { origin: 'null' } })
  assert.equal(res.statusCode, 403)
})

test('POST /api/contact: dominios del cliente y demo pasan el filtro de Origin', async () => {
  process.env.VERCEL_ENV = 'production'
  for (const origin of [
    'https://bossingenieria.com',
    'https://www.bossingenieria.com',
    'https://boss.internetfriends.xyz',
  ]) {
    const res = await callContact({ headers: { origin } })
    // Pasa Origin y falla la validación del cuerpo (400), no el 403.
    assert.equal(res.statusCode, 400, origin)
  }
})

test('POST /api/contact: ALLOWED_ORIGINS se suma a la allowlist', async () => {
  process.env.VERCEL_ENV = 'production'
  const res = await callContact({ headers: { origin: 'https://demo.example' } })
  assert.equal(res.statusCode, 400)
})

test('POST /api/contact: en producción el host del despliegue NO basta', async () => {
  process.env.VERCEL_ENV = 'production'
  const res = await callContact({
    headers: { origin: 'https://preview-abc.vercel.app', host: 'preview-abc.vercel.app' },
  })
  assert.equal(res.statusCode, 403)
})

test('POST /api/contact: en preview el host del despliegue sí pasa', async () => {
  process.env.VERCEL_ENV = 'preview'
  const res = await callContact({
    headers: { origin: 'https://preview-abc.vercel.app', host: 'preview-abc.vercel.app' },
  })
  assert.equal(res.statusCode, 400)
})

// ---------- IP del rate limit ----------

test('clientIp: prefiere x-real-ip de Vercel sobre XFF falsificado', () => {
  assert.equal(clientIp({ 'x-real-ip': '203.0.113.9', 'x-forwarded-for': '1.1.1.1' }), '203.0.113.9')
  assert.equal(clientIp({ 'x-real-ip': '203.0.113.9', 'x-forwarded-for': '9.9.9.9' }), '203.0.113.9')
  assert.equal(clientIp({ 'x-vercel-forwarded-for': '203.0.113.10' }), '203.0.113.10')
})

test('clientIp: si cae a XFF usa el último salto, no el primero', () => {
  assert.equal(clientIp({ 'x-forwarded-for': '1.1.1.1, 203.0.113.9' }), '203.0.113.9')
  assert.equal(clientIp({ 'x-forwarded-for': '9.9.9.9, 203.0.113.9' }), '203.0.113.9')
})

test('clientIp: sin cabeceras devuelve unknown', () => {
  assert.equal(clientIp({}), 'unknown')
  assert.equal(clientIp(), 'unknown')
})

test('XFF falsificado no cambia la clave del limitador', () => {
  const take = createRateLimiter({ max: 1 })
  const first = take(clientIp({ 'x-real-ip': '203.0.113.50', 'x-forwarded-for': '1.1.1.1' }))
  const second = take(clientIp({ 'x-real-ip': '203.0.113.50', 'x-forwarded-for': '2.2.2.2' }))
  assert.equal(first.ok, true)
  assert.equal(second.ok, false, 'el segundo intento debe compartir bucket con el primero')
})

// ---------- Timeouts de Discord ----------

test('postDiscord: pasa AbortSignal con timeout al fetch', async () => {
  let seen
  await postDiscord('https://hooks.invalid/x', {}, async (_url, opts) => {
    seen = opts
    return { ok: true }
  })
  assert.ok(seen.signal instanceof AbortSignal)
  assert.equal(DISCORD_TIMEOUT_MS, 8000)
})

test('postDiscord: timeout de Discord -> error 504 TIMEOUT', async () => {
  const hangingFetch = (_url, opts) =>
    new Promise((_resolve, reject) => {
      opts.signal.addEventListener('abort', () => reject(opts.signal.reason))
    })
  await assert.rejects(
    postDiscord('https://hooks.invalid/x', {}, hangingFetch, { timeoutMs: 25 }),
    (err) => err.status === 504 && err.code === 'TIMEOUT'
  )
})

test('describeDiscordFailure: TIMEOUT -> 504, resto -> 502', () => {
  const timeout = describeDiscordFailure({ code: 'TIMEOUT' })
  assert.equal(timeout.status, 504)
  assert.match(timeout.error, /tardó demasiado/i)
  const failure = describeDiscordFailure({ code: 'HTTP', status: 500 })
  assert.equal(failure.status, 502)
})

test('POST /api/contact: timeout de Discord -> 504 con mensaje claro', async () => {
  process.env.VERCEL_ENV = 'production'
  const res = await withFetch(
    async () => {
      throw new DOMException('The operation was aborted due to timeout', 'TimeoutError')
    },
    () =>
      callContact({
        headers: { origin: 'https://bossingenieria.com', 'x-real-ip': '203.0.113.77' },
        body: { nombre: 'Ana Pérez', tel: '5512345678' },
      })
  )
  assert.equal(res.statusCode, 504)
  assert.equal(res.body.ok, false)
  assert.match(res.body.error, /tardó demasiado/i)
})

test('POST /api/contact: fallo HTTP de Discord -> 502 controlado', async () => {
  process.env.VERCEL_ENV = 'production'
  const res = await withFetch(
    async () => ({ ok: false, status: 500, text: async () => 'boom' }),
    () =>
      callContact({
        headers: { origin: 'https://bossingenieria.com', 'x-real-ip': '203.0.113.78' },
        body: { nombre: 'Ana Pérez', tel: '5512345678' },
      })
  )
  assert.equal(res.statusCode, 502)
  assert.equal(res.body.ok, false)
})
