// Pruebas de los enlaces de contacto (correo y WhatsApp) de la landing.
// Runner: node:test (sin dependencias nuevas). Ejecuta: pnpm test.

import test from 'node:test'
import assert from 'node:assert/strict'

import { BRAND } from '../src/data.js'
import { PUBLIC_DOMAIN, mailtoHref, waHref } from '../src/contact-links.js'

const DEMO_DOMAIN = 'boss.internetfriends.xyz'

// El correo y WhatsApp deben firmar siempre con el dominio del cliente.
test('PUBLIC_DOMAIN es el dominio público del cliente, no el de la demo', () => {
  assert.equal(PUBLIC_DOMAIN, 'bossingenieria.com')
  assert.notEqual(PUBLIC_DOMAIN, DEMO_DOMAIN)
})

test('mailtoHref: asunto, cuerpo y firma con el dominio público', () => {
  const href = mailtoHref()
  assert.ok(href.startsWith(`mailto:${BRAND.email}?`), href)

  const params = new URLSearchParams(href.slice(href.indexOf('?')))
  assert.equal(params.get('subject'), 'Cotización de proyecto — BOSS')

  const body = params.get('body')
  assert.ok(body.includes('Me interesa solicitar una cotización.'), body)
  assert.ok(body.includes(`— Enviado desde ${PUBLIC_DOMAIN}`), body)
  assert.ok(!body.includes(DEMO_DOMAIN), 'la firma no debe mostrar el dominio de la demo')
  assert.ok(!href.includes(DEMO_DOMAIN), 'el href completo no debe mostrar el dominio de la demo')
})

test('waHref: mensaje con el dominio público', () => {
  const href = waHref()
  assert.ok(href.startsWith(`https://wa.me/${BRAND.whatsapp}?`), href)

  const text = new URLSearchParams(href.slice(href.indexOf('?'))).get('text')
  assert.ok(text.includes(`(vía ${PUBLIC_DOMAIN})`), text)
  assert.ok(!text.includes(DEMO_DOMAIN), 'el mensaje no debe mostrar el dominio de la demo')
})
