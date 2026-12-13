// ============================================================
// contact-links.js — enlaces de correo y WhatsApp de la landing
// El dominio del mensaje es fijo (no location.host): la demo del
// portafolio (boss.internetfriends.xyz) también sirve esta landing,
// así que el host del navegador mostraría el dominio equivocado.
// ============================================================

import { BRAND } from './data.js'

export const PUBLIC_DOMAIN = 'bossingenieria.com'

const MAILTO_SUBJECT = 'Cotización de proyecto — BOSS'

export function mailtoHref() {
  const body = [
    'Hola BOSS,',
    '',
    'Me interesa solicitar una cotización.',
    '',
    'Nombre:',
    'Empresa:',
    'Proyecto:',
    'Teléfono:',
    '',
    `— Enviado desde ${PUBLIC_DOMAIN}`,
  ].join('\n')
  return `mailto:${BRAND.email}?subject=${encodeURIComponent(MAILTO_SUBJECT)}&body=${encodeURIComponent(body)}`
}

export function waHref() {
  const text = `Hola BOSS — me interesa una cotización de proyecto. (vía ${PUBLIC_DOMAIN})`
  return `https://wa.me/${BRAND.whatsapp}?text=${encodeURIComponent(text)}`
}
