// ============================================================
// main.js — arranque: DOM story, renderer y motor de scroll
// El scroll dirige el tiempo de un único vuelo continuo.
// ============================================================

import './style.css'
import * as THREE from 'three'
import { BRAND, TOPICS, HERO, FINALE, CLIENTS, TECH, ZONES, STATION_SLUGS } from './data.js'
import waIcon from './assets/whatsapp.svg?raw'
import { buildWorld } from './world.js'

const $ = (sel) => document.querySelector(sel)

// ---------- construcción del DOM narrativo ----------
function buildSections() {
  const root = $('#sections')

  // hero
  const hero = document.createElement('section')
  hero.className = 'section hero'
  hero.id = 'inicio'
  hero.dataset.idx = '0'
  hero.dataset.slug = 'inicio'
  hero.innerHTML = `
    <div class="inner">
      <div class="hero-eyebrow">${HERO.eyebrow}</div>
      <h1 class="hero-title">${HERO.title}<span>.</span></h1>
      <p class="hero-sub">${HERO.sub}</p>
      <p class="hero-sub hero-sub-mobile">${HERO.subMobile}</p>
      <div class="hero-chips">${HERO.chips.map((c) => `<span>${c}</span>`).join('')}</div>
      <div class="hero-ctas">
        <a class="btn btn-primary" href="#${STATION_SLUGS[HERO.ctaGoto]}" data-goto="${HERO.ctaGoto}">${HERO.cta[0]}</a>
        <button class="btn btn-ghost" type="button" id="tour-btn">${HERO.cta[1]}</button>
      </div>
    </div>
    <div class="scroll-hint">desliza para recorrer<i></i></div>
  `
  root.appendChild(hero)

  // estaciones 01–14
  TOPICS.forEach((tp, i) => {
    const sec = document.createElement('section')
    sec.className = `section ${i % 2 === 0 ? 'align-left' : 'align-right'}`
    sec.id = tp.slug
    sec.dataset.idx = String(i + 1)
    sec.dataset.slug = tp.slug
    sec.style.setProperty('--accent', tp.accent)
    sec.innerHTML = `
      <div class="inner">
        <div class="ghost-num" aria-hidden="true">${tp.id}</div>
        <div class="station">
          <div class="station-card">
            <div class="kicker">${tp.kicker}</div>
            <div class="station-num">${tp.id}</div>
            <h2>${tp.title}</h2>
            <p>${tp.desc}</p>
            <div class="spec"><b>${TECH[i].tag}</b><span>${TECH[i].note}</span></div>
            <div class="tags">${tp.tags.map((t) => `<span>${t}</span>`).join('')}</div>
          </div>
        </div>
      </div>
    `
    root.appendChild(sec)
  })

  // final / contacto — extensiones: WhatsApp, mailto enriquecido, mapa temático y carrusel
  const mailtoHref = () => {
    const subject = 'Cotización de proyecto — BOSS'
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
      '— Enviado desde boss.internetfriends.xyz',
    ].join('\n')
    return `mailto:${BRAND.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
  }
  const navWa = document.getElementById('nav-wa')
  if (navWa) {
    navWa.href = `https://wa.me/${BRAND.whatsapp}?text=${encodeURIComponent('Hola BOSS — quiero cotizar un proyecto.')}`
    navWa.setAttribute('aria-label', 'WhatsApp')
    // sin <title> del SVG: evita “WhatsAppWhatsApp” en el texto accesible
    const chipIcon = waIcon.replace(/<title>[\s\S]*?<\/title>/i, '')
    navWa.innerHTML = `<span class="wa-chip-glyph" aria-hidden="true">${chipIcon}</span><span class="wa-chip-label">WhatsApp</span>`
  }
  const waHref = () => {
    const text = 'Hola BOSS — me interesa una cotización de proyecto. (vía boss.internetfriends.xyz)'
    return `https://wa.me/${BRAND.whatsapp}?text=${encodeURIComponent(text)}`
  }
  const mapEmbed = `https://www.google.com/maps?q=${encodeURIComponent(BRAND.mapsQuery)}&z=16&hl=es&output=embed`
  const mapLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(BRAND.mapsQuery)}`
  const belt = CLIENTS.map((c) => `<img class="logo${c.gray ? ' logo--gray' : ''}" src="${c.src}" alt="${c.name}" title="${c.name}" decoding="async">`).join('')

  const fin = document.createElement('section')
  fin.className = 'section finale'
  fin.id = 'contacto'
  fin.dataset.idx = '15'
  fin.dataset.slug = 'contacto'
  fin.innerHTML = `
    <div class="inner">
      <div class="kicker">${FINALE.kicker}</div>
      <h2>${FINALE.title}</h2>
      <p>${FINALE.desc}</p>
      <div class="contact-card contact-plate">
        <a class="wa-main" href="${waHref()}">
          <span class="wa-glyph-wrap">${waIcon}</span>
          <span class="wa-body">
            <h3>WhatsApp directo</h3>
            <strong class="wa-num">${BRAND.phones[0]}</strong>
            <span class="wa-sub">Respuesta en horario hábil · otros: ${BRAND.phones.slice(1).join(' · ')}</span>
          </span>
          <span class="wa-go">Abrir chat ↗</span>
        </a>
        <a class="wa-mail" href="${mailtoHref()}"><span>o escríbenos por correo</span><strong>${BRAND.email}</strong></a>
        <a class="map-hit" href="${mapLink}" target="_blank" rel="noopener" aria-label="Abrir ubicación en Google Maps">
          <div class="map-frame"><iframe src="${mapEmbed}" title="Mapa — ${BRAND.address}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" tabindex="-1"></iframe></div>
          <div class="map-foot">
            <span>${BRAND.address}<br>${BRAND.legal}</span>
          </div>
        </a>
      </div>
      <div class="sectors">${BRAND.sectors.map((s) => `<span>${s}</span>`).join('')}</div>
      <div class="clients-plate">
        <div class="plate-head">Confían en nosotros</div>
        <div class="logo-belt"><div class="logo-track">${belt}${belt}</div></div>
      </div>
      <div class="legal">© ${new Date().getFullYear()} ${BRAND.name} · <a href="#inicio" data-goto="0">↑ inicio</a></div>
    </div>
  `
  root.appendChild(fin)

  // ---------- escenario 16 · COTIZACIÓN (formulario mínimo → CRM) ----------
  const quote = document.createElement('section')
  quote.className = 'section align-left quote-section'
  quote.id = 'cotizar'
  quote.dataset.idx = '16'
  quote.dataset.slug = 'cotizar'
  quote.innerHTML = `
    <div class="inner">
      <div class="quote-card">
        <div class="kicker">COTIZACIÓN · 16 <small>/ 16</small></div>
        <h2 class="quote-title">Cuéntanos tu proyecto</h2>
        <p class="quote-lede">Con estos datos armamos una propuesta con alcance, tiempos y costo. Elige cómo quieres dar el primer paso: por WhatsApp o enviando la solicitud aquí.</p>
        <form id="quote-form" novalidate>
          <div class="qf-grid">
            <label class="qf-field"><span>Nombre *</span>
              <input name="nombre" required autocomplete="name" placeholder="Tu nombre">
            </label>
            <label class="qf-field"><span>Empresa</span>
              <input name="empresa" autocomplete="organization" placeholder="Opcional">
            </label>
            <label class="qf-field"><span>WhatsApp / tel *</span>
              <input name="tel" required inputmode="tel" autocomplete="tel" placeholder="33 1234 5678">
            </label>
            <label class="qf-field"><span>Correo</span>
              <input name="email" type="email" autocomplete="email" placeholder="tu@correo.com">
            </label>
            <label class="qf-field"><span>Tipo de proyecto</span>
              <select name="tipo">
                ${Object.values(ZONES).map((z) => `<option>${z}</option>`).join('')}
                <option>Otro / no estoy seguro</option>
              </select>
            </label>
            <label class="qf-field"><span>Plazo</span>
              <select name="plazo">
                <option>Urgente (esta semana)</option>
                <option selected>Este mes</option>
                <option>En planeación</option>
                <option>Solo cotización informativa</option>
              </select>
            </label>
          </div>
          <label class="qf-field qf-wide"><span>Requerimiento</span>
            <textarea name="notas" rows="3" placeholder="Sitio, metros lineales, diámetros, si hay planos o visita pendiente…"></textarea>
          </label>
          <div class="qf-hp" aria-hidden="true">
            <label>No rellenar este campo
              <input type="text" name="b_url" tabindex="-1" autocomplete="off">
            </label>
          </div>
          <div class="qf-actions">
            <button class="btn btn-ghost btn-wa-continue" type="button" id="quote-wa" aria-label="Continuar en WhatsApp">
              <span>Continuar en</span>
              <span class="wa-brandmark" aria-hidden="true">${waIcon.replace(/<title>[\s\S]*?<\/title>/i, '')}</span>
            </button>
            <button class="btn btn-primary" type="submit" id="quote-submit">Enviar solicitud</button>
          </div>
          <p class="qf-note">Usamos tus datos solo para cotizar y dar seguimiento a tu proyecto.</p>
          <p class="qf-status" id="quote-status" role="status" aria-live="polite"></p>
        </form>
      </div>
    </div>
  `
  root.appendChild(quote)

  return Array.from(root.querySelectorAll('section'))
}

const sections = buildSections()

// ---------- formulario de cotización: WhatsApp o Discord (vía /api/contact) ----------
const CONTACT_ENDPOINT = '/api/contact'
// Tope del formulario: si el servidor no contesta, no dejamos los botones
// deshabilitados para siempre. El endpoint ya corta a los 8 s; 15 s cubre
// arranques en frío y redes lentas sin colgar la UI.
const CONTACT_TIMEOUT_MS = 15000
{
  const form = document.getElementById('quote-form')
  if (form) {
    const status = document.getElementById('quote-status')
    const submitBtn = document.getElementById('quote-submit')
    const waBtn = document.getElementById('quote-wa')
    const setBusy = (busy) => {
      if (submitBtn) submitBtn.disabled = busy
      if (waBtn) waBtn.disabled = busy
    }
    const read = () => Object.fromEntries([...new FormData(form).entries()].map(([k, v]) => [k, String(v).trim()]))
    const compose = (d) => [
      `Solicitud de cotización — ${BRAND.name}`,
      `Nombre: ${d.nombre}`,
      d.empresa ? `Empresa: ${d.empresa}` : null,
      `Contacto: ${d.tel}${d.email ? ` · ${d.email}` : ''}`,
      `Tipo de proyecto: ${d.tipo}`,
      `Plazo: ${d.plazo}`,
      d.notas ? `Requerimiento: ${d.notas}` : null,
      'Vía: bossingenieria.com · cotización',
    ].filter(Boolean).join('\n')
    const fail = (msg, field) => {
      status.className = 'qf-status err'
      status.textContent = msg
      const el = field ? form.querySelector(`[name="${field}"]`) : null
      if (el) el.focus()
      return false
    }
    const validate = (d) => {
      if (!d.nombre || d.nombre.length < 3) return fail('Necesitamos tu nombre', 'nombre')
      if (!d.tel || d.tel.replace(/\D/g, '').length < 8) return fail('Necesitamos un teléfono o WhatsApp', 'tel')
      if (d.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) return fail('Revisa el correo: parece incompleto', 'email')
      return true
    }
    const openWhatsApp = () => {
      const d = read()
      if (!validate(d)) return
      const text = compose(d)
      window.open(`https://wa.me/${BRAND.whatsapp}?text=${encodeURIComponent(text)}`, '_blank', 'noopener')
      status.className = 'qf-status ok'
      status.textContent = 'Abriendo WhatsApp…'
      setTimeout(() => { status.textContent = 'Continúa la conversación en WhatsApp cuando quieras.' }, 1200)
    }
    const sendDiscord = async () => {
      const d = read()
      if (!validate(d)) return

      setBusy(true)
      status.className = 'qf-status'
      status.textContent = 'Enviando solicitud…'

      let registered = false
      try {
        const res = await fetch(CONTACT_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...d, origen: 'landing-cotizacion' }),
          signal: AbortSignal.timeout(CONTACT_TIMEOUT_MS),
        })
        const payload = await res.json().catch(() => ({}))
        if (!res.ok || !payload.ok) {
          return fail(payload.error || 'No pudimos registrar tu solicitud. Intenta de nuevo.', payload.field)
        }
        registered = true
      } catch (err) {
        if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
          return fail('La solicitud tardó demasiado. Revisa tu conexión e intenta de nuevo.')
        }
        return fail('Sin conexión al servidor. Revisa tu red e intenta de nuevo.')
      } finally {
        // Pase lo que pase (respuesta, error o timeout) los botones se
        // rehabilitan; el timeout garantiza que este bloque siempre corra.
        setBusy(false)
      }

      if (!registered) return

      status.className = 'qf-status ok'
      status.textContent = 'Solicitud enviada. Te contactamos en horario hábil.'
      form.reset()
    }
    if (waBtn) waBtn.addEventListener('click', openWhatsApp)
    form.addEventListener('submit', (e) => { e.preventDefault(); sendDiscord() })
  }
}
const rail = $('#rail')
const railButtons = []
// cola del rail: título delante del nº (título solo en etapa activa);
// Inicio / Contacto / Cotizar y los números quedan siempre visibles (sutiles si inactivos)
const RAIL_STEPS = [
  { label: 'Inicio', num: null },
  ...TOPICS.map((t) => ({ label: t.title, num: t.id })),
  { label: 'Contacto', num: null },
  { label: 'Cotizar', num: null },
]

// ---------- deeplinks: ?s=slug y #slug equivalen ----------
const normalizeSlug = (raw) => String(raw || '').trim().toLowerCase().replace(/^#/, '')
const slugToIndex = (slug) => {
  const i = STATION_SLUGS.indexOf(normalizeSlug(slug))
  return i >= 0 ? i : -1
}
const indexToSlug = (idx) => STATION_SLUGS[idx] || 'inicio'
const currentUrlSlug = () => {
  const s = normalizeSlug(new URLSearchParams(location.search).get('s'))
  if (s) return s
  return normalizeSlug(location.hash)
}
/** Escribe ?s= y #slug alineados. push = clic / teclado; replace = scroll. */
function syncUrl(idx, { push = false } = {}) {
  const slug = indexToSlug(idx)
  if (!push && currentUrlSlug() === slug) {
    const params = new URLSearchParams(location.search)
    if (params.get('s') === slug && normalizeSlug(location.hash) === slug) return
  }
  const url = new URL(location.href)
  url.searchParams.set('s', slug)
  url.searchParams.delete('p')
  const next = `${url.pathname}${url.search}#${slug}`
  if (push) history.pushState({ idx, slug }, '', next)
  else history.replaceState({ idx, slug }, '', next)
}
function resolveDeeplinkIndex() {
  const params = new URLSearchParams(location.search)
  const sRaw = params.get('s')
  if (sRaw != null && String(sRaw).trim() !== '') {
    const fromS = slugToIndex(sRaw)
    return fromS >= 0 ? fromS : 0
  }
  const hashRaw = normalizeSlug(location.hash)
  if (hashRaw) {
    const fromHash = slugToIndex(hashRaw)
    return fromHash >= 0 ? fromHash : 0
  }
  // legado ?p=0..1 → estación más cercana
  const pRaw = params.get('p')
  if (pRaw != null) {
    const v = parseFloat(pRaw)
    if (Number.isFinite(v) && v >= 0 && v <= 1) {
      return Math.min(sections.length - 1, Math.max(0, Math.round(v * 15)))
    }
  }
  return null
}
let applyingHistory = false
let urlBootstrapped = false

sections.forEach((sec, idx) => {
  const step = RAIL_STEPS[idx]
  const slug = indexToSlug(idx)
  const b = document.createElement('a')
  b.href = `#${slug}`
  b.dataset.goto = String(idx)
  const aria = step.num ? `${step.label} ${step.num}` : step.label
  b.setAttribute('aria-label', aria)
  const meta = document.createElement('span')
  meta.className = 'rail-meta'
  meta.setAttribute('aria-hidden', 'true')
  const titleEl = document.createElement('span')
  titleEl.className = 'rail-title'
  titleEl.textContent = step.label
  meta.appendChild(titleEl)
  if (step.num) {
    const numEl = document.createElement('span')
    numEl.className = 'rail-num'
    numEl.textContent = step.num
    meta.appendChild(numEl)
  }
  b.appendChild(meta)
  rail.appendChild(b)
  railButtons.push(b)
})

// dock inferior: prev/next entre escenarios + Detener (móvil)
const SCENE_FIRST = 1
const SCENE_LAST = TOPICS.length // 14 — antes de contacto
const CONTACTO_IDX = SCENE_LAST + 1 // 15
const sceneDock = document.createElement('div')
sceneDock.id = 'scene-dock'
const sceneNav = document.createElement('nav')
sceneNav.id = 'scene-nav'
sceneNav.setAttribute('aria-label', 'Escenarios')
const SCENE_CHEVRON_L =
  '<svg class="scene-nav-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M10.2 3.2 5.4 8l4.8 4.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
const SCENE_CHEVRON_R =
  '<svg class="scene-nav-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M5.8 3.2 10.6 8 5.8 12.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
const scenePrev = document.createElement('button')
scenePrev.type = 'button'
scenePrev.id = 'scene-prev'
scenePrev.setAttribute('aria-label', 'Escenario anterior (tecla ↑)')
scenePrev.title = 'Anterior · ↑'
scenePrev.innerHTML = `${SCENE_CHEVRON_L}<kbd class="scene-nav-kbd" aria-hidden="true">↑</kbd>`
const sceneContact = document.createElement('a')
sceneContact.href = '#contacto'
sceneContact.id = 'scene-contact'
sceneContact.dataset.goto = String(CONTACTO_IDX)
sceneContact.setAttribute('aria-label', 'Ir a Contacto')
sceneContact.textContent = 'Contacto'
const sceneNext = document.createElement('button')
sceneNext.type = 'button'
sceneNext.id = 'scene-next'
sceneNext.setAttribute('aria-label', 'Escenario siguiente (tecla ↓)')
sceneNext.title = 'Siguiente · ↓'
sceneNext.innerHTML = `${SCENE_CHEVRON_R}<kbd class="scene-nav-kbd" aria-hidden="true">↓</kbd>`
const jumpScene = (dir) => {
  const target = Math.min(SCENE_LAST, Math.max(SCENE_FIRST, activeIdx + dir))
  if (target === activeIdx) return
  goToStation(target, { historyMode: 'push' })
}
scenePrev.addEventListener('click', () => jumpScene(-1))
sceneNext.addEventListener('click', () => jumpScene(1))
sceneNav.append(scenePrev, sceneContact, sceneNext)
sceneDock.appendChild(sceneNav)
document.body.appendChild(sceneDock)

const progressBar = $('#progress')

// ---------- renderer ----------
const canvas = $('#scene')
const isMobile = matchMedia('(max-width: 768px)').matches
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isMobile ? 1.75 : 2))
renderer.setSize(innerWidth, innerHeight)
renderer.setClearColor(0x000000, 0) // deja ver el blueprint del body CSS
renderer.toneMapping = THREE.NoToneMapping

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.5, 900)

const world = buildWorld(scene)
const { posCurve, lookCurve, updaters } = world

// sonda de rendimiento (solo lectura, para pruebas)
if (import.meta.env.DEV) window.__BOSS_DEBUG__ = { renderer, scene, world, camera }

// ---------- motor de scroll ----------
// La cámara llega al punto k cuando la sección k está centrada
// (scrollY = k·h  →  p = k/15).
const WAYPOINTS = 16
const anchors = []
for (let k = 0; k <= WAYPOINTS - 1; k++) anchors.push(k / (WAYPOINTS - 1))

// Perfil de velocidad por tramo: spline 2D (Catmull-Rom) que frena al llegar
// a cada estación y acelera a mitad de vuelo. Se remuestrea a una tabla para
// evaluarlo en O(1) por frame; mantiene φ(0)=0 y φ(1)=1 → encuadre exacto.
const velCurve = new THREE.SplineCurve([
  new THREE.Vector2(0, 0),
  new THREE.Vector2(0.16, 0.09),
  new THREE.Vector2(0.5, 0.5),
  new THREE.Vector2(0.84, 0.91),
  new THREE.Vector2(1, 1),
])
const VEL_LUT = (() => {
  const N = 240
  const raw = []
  for (let i = 0; i <= N; i++) {
    const p = velCurve.getPoint(i / N)
    raw.push([p.x, p.y])
  }
  const out = new Float32Array(129)
  let j = 0
  for (let i = 0; i <= 128; i++) {
    const f = i / 128
    while (j < raw.length - 2 && raw[j + 1][0] < f) j++
    const [x0, y0] = raw[j]
    const [x1, y1] = raw[j + 1]
    const u = x1 > x0 ? Math.min(1, Math.max(0, (f - x0) / (x1 - x0))) : 0
    out[i] = y0 + (y1 - y0) * u
  }
  out[0] = 0
  out[128] = 1
  return out
})()
const easeSeg = (f) => {
  const x = Math.min(128, Math.max(0, f * 128))
  const i = Math.floor(x)
  const t = x - i
  const a = VEL_LUT[i]
  const b = VEL_LUT[Math.min(128, i + 1)]
  return a + (b - a) * t
}

function camT(pv) {
  let k = 0, f = 0
  if (pv <= anchors[0]) { k = 0; f = 0 }
  else if (pv >= anchors[15]) { k = 15; f = 0 }
  else {
    while (k < 14 && pv >= anchors[k + 1]) k++
    f = (pv - anchors[k]) / (anchors[k + 1] - anchors[k])
  }
  return (1 + k + easeSeg(f)) / (WAYPOINTS + 1)
}

// ---------- estado de scroll ----------
history.scrollRestoration = 'manual'
let targetP = 0
let p = 0
let activeIdx = -1
let fovNow = 38
let prevCT = null

// ---------- geometría de secciones ----------
// Las secciones solo declaran min-height: el formulario (o el textarea que el
// usuario estira) las hace más altas que el viewport. Por eso el paso entre
// estaciones no es fijo: se miden los offsets reales y se interpola entre
// ellos con un índice continuo (0 → n-1), equivalente al antiguo scrollY / h.
let offsets = []
function measureSections() {
  offsets = sections.map((s) => s.offsetTop)
  for (let i = 1; i < offsets.length; i++) {
    if (offsets[i] <= offsets[i - 1]) offsets[i] = offsets[i - 1] + 1
  }
  return offsets
}
measureSections()

/** Índice continuo (0 → n-1) de la estación bajo una posición de scroll. */
function idxSpaceAt(y) {
  const last = offsets.length - 1
  if (last < 1 || y <= offsets[0]) return 0
  if (y >= offsets[last]) return last
  let i = 0
  while (i < last - 1 && y >= offsets[i + 1]) i++
  const span = offsets[i + 1] - offsets[i]
  return span > 0 ? i + (y - offsets[i]) / span : i
}

/** Posición de scroll de un índice continuo (inversa de idxSpaceAt). */
function scrollForIdxSpace(v) {
  const last = offsets.length - 1
  if (last < 1) return 0
  const clamped = Math.min(last, Math.max(0, v))
  if (clamped >= last) return offsets[last]
  const i = Math.floor(clamped)
  const f = clamped - i
  return offsets[i] + (offsets[i + 1] - offsets[i]) * f
}

function readScroll() {
  // 15 tramos de cámara entre las 16 secciones originales; el escenario 16
  // (COTIZACIÓN) es un tramo propio más allá de p = 1
  targetP = Math.max(0, idxSpaceAt(scrollY) / 15)
  progressBar.style.width = `${Math.min(1, targetP) * 100}%`
  updateActive()
}

// si una sección cambia de alto (formulario, textarea estirado, rotación…)
// se remide y se realinea el motor con la posición actual
if (typeof ResizeObserver !== 'undefined') {
  const sectionObserver = new ResizeObserver(() => {
    measureSections()
    readScroll()
  })
  sections.forEach((s) => sectionObserver.observe(s))
}
function syncSceneDock(idx) {
  const inScenes = idx >= SCENE_FIRST && idx <= SCENE_LAST
  sceneDock.classList.toggle('is-visible', inScenes)
  scenePrev.hidden = !inScenes || idx <= SCENE_FIRST
  sceneNext.hidden = !inScenes || idx >= SCENE_LAST
}

function updateActive() {
  const idx = Math.min(sections.length - 1, Math.max(0, Math.round(idxSpaceAt(scrollY))))
  if (idx !== activeIdx) {
    activeIdx = idx
    sections.forEach((s, i) => s.classList.toggle('active', i === idx))
    railButtons.forEach((b, i) => b.classList.toggle('active', i === idx))
    syncSceneDock(idx)
    if (urlBootstrapped && !applyingHistory) syncUrl(idx, { push: false })
  }
}

function gotoSection(idx, instant = false) {
  const top = Math.round(offsets[idx] ?? 0)
  window.scrollTo({ top, behavior: instant ? 'instant' : (reduced ? 'auto' : 'smooth') })
}

// ---------- viajes entre escenarios: vuelo al destino ----------
// En vez de tapar la escena, la cámara vuela por el trazado hasta el
// escenario pedido: recorre el mundo, frena en el encuadre exacto y deja el
// scroll alineado con la sección. La duración crece con la distancia.
const flight = { on: false, fromP: 0, toP: 0, t0: 0, dur: 0, target: 0, raf: 0 }
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)

function flyTo(idx) {
  const dist = Math.abs(idx - activeIdx)
  if (dist <= 1 || reduced) { gotoSection(idx, true); return }
  cancelTour()
  flight.on = true
  flight.fromP = p
  flight.toP = idx / 15                       // misma escala que el scroll
  flight.t0 = performance.now()
  flight.dur = Math.min(3400, 900 + dist * 150)   // vuelo visible, no un salto
  flight.target = idx
  document.documentElement.style.scrollSnapType = 'none'
}

function endFlight() {
  flight.on = false
  document.documentElement.style.scrollSnapType = ''
}

/** Navegación unificada: rail, nav, dock, teclado y deeplinks. */
function goToStation(idx, { historyMode = 'push', instant = false } = {}) {
  const target = Math.min(sections.length - 1, Math.max(0, Number(idx) || 0))
  cancelTour()
  if (historyMode === 'push') syncUrl(target, { push: true })
  else if (historyMode === 'replace') syncUrl(target, { push: false })
  if (Math.abs(target - activeIdx) > 1) flyTo(target)
  else gotoSection(target, instant)
}

function applyHistoryStation(idx) {
  applyingHistory = true
  cancelTour()
  endFlight()
  const target = Math.min(sections.length - 1, Math.max(0, Number(idx) || 0))
  gotoSection(target, true)
  p = targetP = target / 15
  updateActive()
  requestAnimationFrame(() => { applyingHistory = false })
}

document.querySelectorAll('[data-goto]').forEach((a) => {
  a.addEventListener('click', (e) => {
    e.preventDefault()
    goToStation(Number(a.dataset.goto), { historyMode: 'push' })
  })
})

// ---------- recorrido automático ----------
// "Recorrer servicios" activa un piloto automático estación por estación.
// El tiempo de lectura por estación es proporcional a su texto:
// más letras → más espera (2400 ms base + 14 ms/carácter, techo 8 s).
const TOUR_STOP_LABEL = 'Detener recorrido'
const TOUR_START_LABEL = HERO.cta[1]
const tour = { on: false, timer: 0, raf: 0 }
const tourBtn = $('#tour-btn')

const stationText = (i) => {
  if (i === 15) return `${FINALE.title} ${FINALE.desc}`
  if (i === 16) return 'Cotización Cuéntanos tu proyecto datos de contacto requerimiento'
  const t = TOPICS[i - 1]
  return `${t.title} ${t.desc} ${t.tags.join(' ')}`
}
const tourDelay = (i) => Math.min(8000, 2400 + stationText(i).length * 14)

// play/stop del recorrido (dock; en stop = anillo radial de progreso por estación)
const TOUR_PLAY_MARK = '▶'
const TOUR_STOP_MARK = '■'
const TOUR_RING_R = 15.5
const TOUR_RING_LEN = 2 * Math.PI * TOUR_RING_R
const tourToggle = document.createElement('button')
tourToggle.id = 'tour-toggle'
tourToggle.type = 'button'
tourToggle.setAttribute('aria-pressed', 'false')
tourToggle.innerHTML = `
  <svg class="tour-progress" viewBox="0 0 36 36" aria-hidden="true" focusable="false">
    <circle class="tour-progress-track" cx="18" cy="18" r="${TOUR_RING_R}" fill="none" />
    <circle class="tour-progress-value" cx="18" cy="18" r="${TOUR_RING_R}" fill="none" />
  </svg>
  <span class="tour-toggle-icon" aria-hidden="true">${TOUR_PLAY_MARK}</span>`
sceneDock.appendChild(tourToggle)
const tourIcon = tourToggle.querySelector('.tour-toggle-icon')
const tourProgressValue = tourToggle.querySelector('.tour-progress-value')
tourProgressValue.style.strokeDasharray = `${TOUR_RING_LEN}`
tourProgressValue.style.strokeDashoffset = `${TOUR_RING_LEN}`

function setTourProgress(p) {
  const t = Math.min(1, Math.max(0, p))
  tourToggle.style.setProperty('--tour-p', t.toFixed(4))
  tourProgressValue.style.strokeDashoffset = `${TOUR_RING_LEN * (1 - t)}`
}

function clearTourProgressAnim() {
  cancelAnimationFrame(tour.raf)
  tour.raf = 0
  setTourProgress(0)
}

function syncTourControls() {
  const on = tour.on
  tourBtn.textContent = on ? TOUR_STOP_LABEL : TOUR_START_LABEL
  tourToggle.classList.toggle('is-playing', on)
  tourToggle.setAttribute('aria-pressed', on ? 'true' : 'false')
  tourToggle.setAttribute(
    'aria-label',
    on ? 'Detener recorrido automático' : 'Reproducir recorrido automático',
  )
  tourToggle.title = on ? 'Detener recorrido' : 'Reproducir recorrido'
  tourIcon.textContent = on ? TOUR_STOP_MARK : TOUR_PLAY_MARK
  if (!on) clearTourProgressAnim()
}

function startTour() {
  if (tour.on) return
  tour.on = true
  hideKbdHint()
  document.body.classList.add('touring')
  syncTourControls()
  const LAST = sections.length - 1
  const step = (i) => {
    if (!tour.on) return
    gotoSection(i)
    const inScenes = i >= SCENE_FIRST && i <= SCENE_LAST
    const delay = tourDelay(i)
    cancelAnimationFrame(tour.raf)
    tour.raf = 0
    // anillo radial solo mientras el dock de escenarios está a la vista
    if (!inScenes) {
      setTourProgress(0)
    } else if (reduced) {
      setTourProgress(1)
    } else {
      const t0 = performance.now()
      setTourProgress(0)
      const tick = (now) => {
        if (!tour.on) return
        const p = Math.min(1, (now - t0) / delay)
        setTourProgress(p)
        if (p < 1) tour.raf = requestAnimationFrame(tick)
      }
      tour.raf = requestAnimationFrame(tick)
    }
    tour.timer = setTimeout(() => {
      if (!tour.on || i >= LAST) { stopTour(); return }
      step(i + 1)
    }, delay)
  }
  step(Math.max(1, Math.min(LAST, activeIdx)))
}

function stopTour() {
  clearTimeout(tour.timer)
  cancelAnimationFrame(tour.raf)
  tour.raf = 0
  tour.on = false
  document.body.classList.remove('touring')
  syncTourControls()
}

function cancelTour() {
  if (tour.on) stopTour()
}

function toggleTour(e) {
  e.preventDefault()
  tour.on ? stopTour() : startTour()
}

tourBtn.addEventListener('click', toggleTour)
tourToggle.addEventListener('click', toggleTour)
syncTourControls()

const isTourControl = (t) =>
  t instanceof Element && !!t.closest('#tour-toggle, #tour-btn')

// Dentro de un campo del formulario el teclado manda: las flechas mueven el
// cursor, cambian la opción del <select> o hacen scroll en el textarea.
const isFormField = (t) =>
  t instanceof Element &&
  !!t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')

// gestos del usuario detienen el tour (excepto el propio play/stop)
addEventListener('wheel', cancelTour, { passive: true })
addEventListener(
  'touchstart',
  (e) => {
    if (isTourControl(e.target)) return
    cancelTour()
  },
  { passive: true },
)
addEventListener('keydown', (e) => {
  if (isTourControl(e.target)) return
  cancelTour()
})

// ---------- mueblería de plano sobre el relieve ----------
// El primer cuadro es una hoja de plano: marco con esquinas, cajetín,
// escalímetro y la llamada de Guadalajara. El fondo de color sólido y su
// disolución viven en el 3D (hero.js): el mapa se lee sobre color plano y el
// color se retira para dar paso a los escenarios.
const sheet = document.createElement('div')
sheet.id = 'sheet'
sheet.setAttribute('aria-hidden', 'true')
sheet.innerHTML = `
  <span class="tick tl"></span><span class="tick tr"></span>
  <span class="tick bl"></span><span class="tick br"></span>
  <div class="plan-title">
    <b>PLANO DE OPERACIÓN · LÁMINA 01 / 15</b>
    <span>20°40′38″N · 103°20′51″O</span>
    <i>14 FRENTES DE TRABAJO</i>
  </div>
  <div class="plan-scale"><b>ESC 1:8 000 000</b><i></i></div>
  <div class="plan-callout">
    <b>NIVEL 03 · SEDE Y TALLER</b>
    <span>RADIO DE ATENCIÓN · ZMG</span>
  </div>`
document.body.appendChild(sheet)
const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
function updateSheet(heroP) {
  // la mueblería aparece con el plano y se retira antes de que llegue la
  // tarjeta del escenario 01 (así nunca se cruza con su texto)
  sheet.style.opacity = (1 - smoothstep(0.05, 0.34, heroP)).toFixed(3)
  sheet.style.visibility = heroP > 0.38 ? 'hidden' : 'visible'
}

const brandEl = document.querySelector('#nav .brand')
function updateBrand(heroP) {
  // oculto mientras el héroe muestra BOSS.; aparece al salir del primer cuadro
  if (!brandEl) return
  const o = reduced ? (heroP > 0.2 ? 1 : 0) : smoothstep(0.22, 0.62, heroP)
  brandEl.style.opacity = o.toFixed(3)
  brandEl.style.pointerEvents = o < 0.08 ? 'none' : 'auto'
  brandEl.setAttribute('aria-hidden', o < 0.08 ? 'true' : 'false')
}

// ---------- navegación por teclado (discreta, con chip de ayuda) ----------
// ↑/↓/AvPág/RePág/←/→ una sección a la vez · Inicio/Fin a los extremos
const KBD_HINT = document.createElement('div')
KBD_HINT.id = 'kbd-hint'
KBD_HINT.setAttribute('aria-hidden', 'true')
KBD_HINT.innerHTML = '<kbd>↑</kbd><kbd>↓</kbd> teclado'
document.body.appendChild(KBD_HINT)
let kbdUsed = false
const showKbdHint = () => { KBD_HINT.classList.add('show'); KBD_HINT.classList.remove('hide') }
const hideKbdHint = () => { KBD_HINT.classList.add('hide'); KBD_HINT.classList.remove('show') }
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  setTimeout(() => { if (!kbdUsed && !tour.on) showKbdHint() }, 1600)
  setTimeout(() => { if (!kbdUsed) hideKbdHint() }, 12000)
}
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (isFormField(e.target)) return
  const nav = {
    ArrowDown: 1, PageDown: 1, ArrowRight: 1,
    ArrowUp: -1, PageUp: -1, ArrowLeft: -1,
    Home: -999, End: 999,
  }[e.key]
  if (nav === undefined) return
  e.preventDefault()
  cancelTour()
  kbdUsed = true
  hideKbdHint()
  const last = sections.length - 1
  const tgt = nav === -999 ? 0 : nav === 999 ? last : Math.max(0, Math.min(last, activeIdx + nav))
  goToStation(tgt, { historyMode: 'push', instant: true })
})

// si el usuario hace scroll, el vuelo se corta y él manda (el teclado ya
// reconduce el vuelo por su cuenta, así que no cuenta como interrupción)
for (const ev of ['wheel', 'touchstart']) {
  addEventListener(ev, () => { if (flight.on) endFlight() }, { passive: true })
}
addEventListener('scroll', readScroll, { passive: true })
addEventListener('resize', () => {
  measureSections()
  renderer.setSize(innerWidth, innerHeight)
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  world.hero.resize()
  readScroll()
})

// deeplink ?s=slug | #slug (legado ?p=0..1)
{
  const deeplinkIdx = resolveDeeplinkIndex()
  if (deeplinkIdx != null && deeplinkIdx > 0) {
    scrollTo(0, 0)
    requestAnimationFrame(() => {
      gotoSection(deeplinkIdx, true)
      p = targetP = deeplinkIdx / 15
      syncUrl(deeplinkIdx, { push: false })
      updateActive()
      urlBootstrapped = true
    })
  } else {
    scrollTo(0, 0)
    syncUrl(0, { push: false })
    urlBootstrapped = true
  }
}

addEventListener('popstate', (e) => {
  const fromState = e.state && Number.isFinite(e.state.idx) ? e.state.idx : resolveDeeplinkIndex()
  applyHistoryStation(fromState == null ? 0 : fromState)
})

addEventListener('hashchange', () => {
  if (applyingHistory) return
  const idx = slugToIndex(location.hash)
  if (idx < 0) return
  if (idx === activeIdx) {
    syncUrl(idx, { push: false })
    return
  }
  applyHistoryStation(idx)
})

// ---------- bucle ----------
const camPos = new THREE.Vector3()
const camLook = new THREE.Vector3()
const tailPos = new THREE.Vector3()
const tailLook = new THREE.Vector3()
const clock = new THREE.Clock()
let firstFrame = true

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05)
  const t = clock.elapsedTime

  // vuelo al escenario pedido: se conduce el progreso y el scroll a la vez
  if (flight.on) {
    const u = Math.min(1, (performance.now() - flight.t0) / flight.dur)
    p = flight.fromP + (flight.toP - flight.fromP) * easeInOut(u)
    targetP = p
    window.scrollTo(0, scrollForIdxSpace(p * 15))
    if (u >= 1) endFlight()
  }
  // amortiguación del scroll (se salta durante el vuelo, ya va conducido)
  if (!flight.on) {
    const k = 1 - Math.exp(-dt * (reduced ? 1000 : 4.6))
    p += (targetP - p) * k
  }

  const ct = camT(Math.min(1, p))
  posCurve.getPoint(ct, camPos)
  lookCurve.getPoint(ct, camLook)
  // tramo propio de COTIZACIÓN (p > 1): del cierre al cabezal, "el siguiente
  // tramo es tuyo", con el mismo perfil de velocidad
  if (p > 1) {
    const u = Math.min(1, (p - 1) * 15)
    const e = easeSeg(u)
    tailPos.copy(camPos); tailLook.copy(camLook)
    posCurve.getPoint(1, tailPos)
    lookCurve.getPoint(1, tailLook)
    camPos.lerpVectors(tailPos, world.quote.pos, e)
    camLook.lerpVectors(tailLook, world.quote.look, e)
  }

  // disolución del plano de México conforme el vuelo llega a la estación 01
  const heroP = Math.min(1, p / (1 / 15))
  world.hero.setProgress(heroP, camera)
  updateSheet(heroP)
  updateBrand(heroP)

  // vaivén sutil (vida) + garde de altura
  if (!reduced) {
    camPos.x += Math.sin(t * 0.55) * 0.16
    camPos.y += Math.sin(t * 0.85 + 2) * 0.1
  }
  if (camPos.y < 1.2) camPos.y = 1.2

  camera.position.copy(camPos)
  camera.lookAt(camLook)

  // golpe de fov según velocidad de vuelo
  const speed = prevCT === null ? 0 : Math.abs(ct - prevCT) / Math.max(dt, 1e-4)
  prevCT = ct
  const fovTarget = 38 + Math.min(speed * 30, 6.5)
  fovNow += (fovTarget - fovNow) * (1 - Math.exp(-dt * 3))
  if (Math.abs(fovNow - camera.fov) > 0.01) {
    camera.fov = fovNow
    camera.updateProjectionMatrix()
  }

  // animaciones del mundo
  for (const u of updaters) u(t, dt, camera)

  renderer.render(scene, camera)

  if (firstFrame) {
    firstFrame = false
    document.body.classList.add('ready')
  }
  requestAnimationFrame(frame)
}

readScroll()
updateActive()
frame()
