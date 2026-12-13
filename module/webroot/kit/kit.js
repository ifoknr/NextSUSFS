/* Shared design kit (design 8): theme engine, background, icons, Ghosty eyes, toast,
   dialogs, sheets, page motion and the navigation pill. Copied byte for byte between
   tools; everything tool specific comes in through kitInit(tool). */
import { KIT_THEMES } from './themes.js'
import { KIT_ICONS } from './icons.js'

const KIT_URL = new URL('.', import.meta.url).href
const root = document.documentElement

/* INFO: Defaults, overridden by the tool config passed to kitInit(). */
const cfg = {
  sticker: null,
  stickerAlt: { ar: '', en: '' },
  storage: { mode: 'kit/mode', theme: 'kit/theme' },
  defaultTheme: KIT_THEMES[0].id,
  defaultMode: 'system'
}

export const KIT_MODES = [ 'light', 'dark', 'amoled', 'system' ]
export const kitThemes = KIT_THEMES

/* INFO: Background pattern, the 18 approved stickers at fixed spots. [file, left%, top%, size, rotation] */
const PATTERN = [
  [ 's1-01', 4, 2, 62, -14 ], [ 's2-04', 38, 5, 54, 9 ], [ 's1-14', 76, 1, 66, -6 ],
  [ 'u01', 18, 14, 58, 12 ], [ 's4-06', 60, 17, 60, -10 ], [ 's1-02', 86, 25, 56, 16 ],
  [ 's5-14', 2, 28, 60, -4 ], [ 's3-01', 40, 31, 64, 18 ], [ 'single-flower', 22, 43, 56, -16 ],
  [ 's5-02', 70, 41, 58, 7 ], [ 's2-03', 6, 56, 62, 10 ], [ 's1-07', 50, 54, 60, -12 ],
  [ 'u04', 84, 60, 58, -5 ], [ 's1-03', 28, 68, 64, 6 ], [ 'single-hearts', 64, 72, 54, -15 ],
  [ 's4-02', 4, 82, 58, -9 ], [ 's5-04', 42, 85, 62, 13 ], [ 's2-02', 80, 88, 56, -7 ]
]

export function kitAsset(path) {
  return KIT_URL + path
}

/* INFO: Stickers are WebP made from the approved PNGs (.github/scripts/kit-gen-stickers.py):
           400 px for the hero and brand, 192 px in stickers/bg/ for the faint pattern. */
export function kitStickerUrl(name, { small = false } = {}) {
  return kitAsset(`stickers/${small ? 'bg/' : ''}${name}.webp`)
}

function isArabic() {
  return /^ar\b/i.test(root.getAttribute('lang') || '')
}

/* ---------- Icons ---------- */
export function kitIcon(name, size = 18, extraClass = '') {
  const body = KIT_ICONS[name]
  if (!body) return ''

  return `<svg class="kit-ico ${extraClass}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`
}

/* ---------- Ghosty eyes over primary buttons ---------- */
function ell(cx, cy, rx, ry) {
  return `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`
}

let eyeSeed = 0

/* INFO: Poses: look, left, right, up (open eyes), closed, happy (arcs). Each pair blinks and
           glances on its own offset so several pairs never move in sync. */
export function kitEyes(pose = 'look') {
  const k = eyeSeed++ % 7
  const gd = `animation-delay:-${(k * 1.3).toFixed(1)}s`
  const bd = `animation-delay:-${(k * 0.9 + 0.4).toFixed(1)}s`
  const off = { look: [ 0, 0 ], left: [ -5, 1 ], right: [ 5, 1 ], up: [ 0, -3.6 ] }[pose]

  let fill = ''
  let stroke = ''
  if (off) {
    const r = (n) => Math.round(n * 100) / 100
    fill = ell(r(12.4 + off[0]), r(10.4 + off[1]), 2, 3.4) + ell(r(19.6 + off[0]), r(10.4 + off[1]), 2, 3.4)
  } else if (pose === 'happy') {
    stroke = 'M10 11.6Q12.4 7.8 14.8 11.6M17.2 11.6Q19.6 7.8 22 11.6'
  } else {
    stroke = 'M10 10.2Q12.4 13 14.8 10.2M17.2 10.2Q19.6 13 22 10.2'
  }

  return '<svg class="kit-peek" viewBox="0 0 32 17" width="32" height="17" aria-hidden="true">' +
    '<path d="M1.2 17.6C1.2 7.6 7.4 1.2 16 1.2C24.6 1.2 30.8 7.6 30.8 17.6" fill="#EDE9DC" stroke="#1E1D1B" stroke-width="1.4"></path>' +
    `<g class="kit-glance" style="${gd}"><g class="kit-blink" style="${bd}">` +
    (fill ? `<path d="${fill}" fill="#1E1D1B"></path>` : '') +
    (stroke ? `<path d="${stroke}" fill="none" stroke="#1E1D1B" stroke-width="1.7" stroke-linecap="round"></path>` : '') +
    '</g></g></svg>'
}

/* ---------- Theme engine ---------- */
function read(key) {
  try { return localStorage.getItem(key) } catch { return null }
}

function write(key, value) {
  try { localStorage.setItem(key, value) } catch {}
}

const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null

export function kitGetMode() {
  const mode = read(cfg.storage.mode)

  return KIT_MODES.includes(mode) ? mode : cfg.defaultMode
}

export function kitGetTheme() {
  const id = read(cfg.storage.theme)

  return KIT_THEMES.some((theme) => theme.id === id) ? id : cfg.defaultTheme
}

export function kitIsDark() {
  const mode = kitGetMode()
  if (mode === 'system') return !!(darkQuery && darkQuery.matches)

  return mode !== 'light'
}

function applyTheme() {
  const mode = kitGetMode()

  root.setAttribute('data-kit-theme', kitGetTheme())
  root.setAttribute('data-kit-mode', kitIsDark() ? 'dark' : 'light')
  root.toggleAttribute('data-kit-amoled', mode === 'amoled')

  document.querySelectorAll('[data-kit-mode-toggle]').forEach(paintModeToggle)
  window.dispatchEvent(new CustomEvent('kit:theme', { detail: { theme: kitGetTheme(), mode } }))
}

export function kitSetMode(mode) {
  if (!KIT_MODES.includes(mode)) return

  write(cfg.storage.mode, mode)
  applyTheme()
}

export function kitSetTheme(id) {
  if (!KIT_THEMES.some((theme) => theme.id === id)) return

  write(cfg.storage.theme, id)
  applyTheme()
}

export function kitToggleDark() {
  kitSetMode(kitIsDark() ? 'light' : 'dark')
}

function paintModeToggle(button) {
  button.innerHTML = kitIcon(kitIsDark() ? 'sun' : 'moon', 20)
}

export function kitThemeName(id) {
  const theme = KIT_THEMES.find((t) => t.id === id) || KIT_THEMES[0]

  return isArabic() ? theme.ar : theme.en
}

/* INFO: Two groups on a real grid so every row is full: 8 (4 x 2) then 5 in one row.
           Each cell previews the theme in the current mode: primary, card, background. */
export function kitThemePicker(container, labels) {
  const render = () => {
    const current = kitGetTheme()
    const mode = kitIsDark() ? 'dark' : 'light'

    const cell = (theme) => {
      const on = theme.id === current
      const c = theme[mode]

      return `
        <button type="button" class="kit-tcell" data-kit-theme-id="${theme.id}" aria-pressed="${on}">
          <span class="kit-tsw" aria-hidden="true" style="background: conic-gradient(from -30deg, ${c.p} 0 120deg, ${c.sc} 120deg 240deg, ${c.bg} 240deg);"></span>
          <span class="kit-tname">${isArabic() ? theme.ar : theme.en}</span>
          ${on ? `<span class="kit-tcheck" aria-hidden="true">${kitIcon('check', 11).replace('stroke-width="2"', 'stroke-width="3.2"')}</span>` : ''}
        </button>
      `
    }

    container.innerHTML = `
      <div class="kit-themes-head">
        <span class="kit-setrow-label">${labels.colors}</span>
        <span class="kit-themes-name">${kitThemeName(current)}</span>
      </div>
      <div class="kit-themes-groups">
        <div class="kit-tgroup" role="group" aria-label="${labels.mine}">
          <span class="kit-tgroup-label">${labels.mine}</span>
          <div class="kit-tgrid" style="--kit-cols: 4;">${KIT_THEMES.slice(0, 8).map(cell).join('')}</div>
        </div>
        <div class="kit-tgroup" role="group" aria-label="${labels.soft}">
          <span class="kit-tgroup-label">${labels.soft}</span>
          <div class="kit-tgrid" style="--kit-cols: 5;">${KIT_THEMES.slice(8).map(cell).join('')}</div>
        </div>
      </div>
    `
  }

  if (!container.kitPickerBound) {
    container.kitPickerBound = true
    container.addEventListener('click', (event) => {
      const id = event.target.closest('[data-kit-theme-id]')?.getAttribute('data-kit-theme-id')
      if (!id || id === kitGetTheme()) return

      kitHaptic()
      kitSetTheme(id)
    })
    window.addEventListener('kit:theme', () => {
      if (container.isConnected) render()
    })
  }

  render()
}

/* ---------- Background ---------- */
/* INFO: The paper grain is one small noise tile the browser rasterises once and repeats.
           A full-screen live SVG filter had to be redrawn by the phone, which made the
           WebUI slow to open and to scroll. Same filter, same look. */
const GRAIN_TILE = 'url("data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180">' +
  '<filter id="g" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">' +
  '<feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch"/>' +
  '<feColorMatrix type="matrix" values="0.733 0.733 0.733 0 -0.6 0.733 0.733 0.733 0 -0.6 0.733 0.733 0.733 0 -0.6 0 0 0 0 1"/>' +
  '</filter><rect width="100%" height="100%" filter="url(#g)"/></svg>') + '")'

/* INFO: The sticker pattern is decoration, so it waits until the first screen is drawn
           and then fades in, instead of holding up the opening of the WebUI. */
function mountPattern(pattern) {
  pattern.innerHTML = PATTERN.map(([ name, left, top, size, rot ]) =>
    `<img src="${kitStickerUrl(name, { small: true })}" alt="" width="${size}" height="${size}" decoding="async" style="left: ${left}%; top: ${top}%; width: ${size}px; height: ${size}px; transform: rotate(${rot}deg);">`
  ).join('')

  const imgs = [ ...pattern.querySelectorAll('img') ]
  Promise.all(imgs.map((img) => (img.decode ? img.decode() : Promise.resolve()).catch(() => {})))
    .then(() => pattern.classList.add('is-ready'))
}

function mountBackdrop() {
  if (document.querySelector('.kit-backdrop')) return

  const pattern = document.createElement('div')
  pattern.className = 'kit-backdrop'
  pattern.setAttribute('aria-hidden', 'true')

  const grain = document.createElement('div')
  grain.className = 'kit-grain'
  grain.setAttribute('aria-hidden', 'true')
  grain.style.backgroundImage = GRAIN_TILE

  document.body.prepend(pattern, grain)

  const later = () => setTimeout(() => mountPattern(pattern), 120)
  if (document.readyState === 'complete') later()
  else window.addEventListener('load', later, { once: true })
}

/* ---------- Declarative bits: stickers, icons, eyes ---------- */
export function kitHydrate(scope = document) {
  const stickerAlt = isArabic() ? cfg.stickerAlt.ar : cfg.stickerAlt.en

  scope.querySelectorAll('img[data-kit-sticker]').forEach((img) => {
    if (cfg.sticker && img.getAttribute('data-kit-src') !== cfg.sticker) {
      img.src = kitStickerUrl(cfg.sticker)
      img.setAttribute('data-kit-src', cfg.sticker)
    }
    if (img.getAttribute('alt') !== stickerAlt) img.setAttribute('alt', stickerAlt)
  })

  scope.querySelectorAll('[data-kit-icon]').forEach((el) => {
    const name = el.getAttribute('data-kit-icon')
    if (el.getAttribute('data-kit-icon-done') === name) return

    el.innerHTML = kitIcon(name, Number(el.getAttribute('data-kit-size')) || 18)
    el.setAttribute('data-kit-icon-done', name)
  })

  scope.querySelectorAll('[data-kit-eyes]').forEach((el) => {
    if (el.querySelector(':scope > .kit-peek')) return

    el.insertAdjacentHTML('beforeend', kitEyes(el.getAttribute('data-kit-eyes') || 'look'))
  })

  scope.querySelectorAll('[data-kit-mode-toggle]').forEach((el) => {
    if (!el.firstElementChild) paintModeToggle(el)
  })

  kitFullTitle(scope)
}

/* INFO: Single-line text that may be cut with an ellipsis (key/value values, .kit-ellipsis,
           mono row descriptions) gets its full text as title. A title written by the tool is kept;
           titles set here follow the text when it changes. Runs from kitHydrate automatically. */
const FULL_TITLE = '.kit-kv-k, .kit-kv-v, .kit-ellipsis, .kit-row-desc.kit-mono'

export function kitFullTitle(scope = document) {
  const list = [...scope.querySelectorAll(FULL_TITLE)]
  if (scope.matches && scope.matches(FULL_TITLE)) list.push(scope)

  list.forEach((el) => {
    const auto = el.hasAttribute('data-kit-title')
    if (el.hasAttribute('title') && !auto) return

    const text = el.textContent.replace(/\s+/g, ' ').trim()
    if (!text) return
    if (el.getAttribute('title') !== text) el.setAttribute('title', text)
    if (!auto) el.setAttribute('data-kit-title', '')
  })
}

/* ---------- Haptics ---------- */
export function kitHaptic(ms = 8) {
  try {
    if (navigator.vibrate) navigator.vibrate(ms)
  } catch {}
}

/* ---------- Animation helper ---------- */
function afterAnimation(el, fallbackMs) {
  return new Promise((resolve) => {
    let done = false
    const finish = () => {
      if (done) return
      done = true
      el.removeEventListener('animationend', onEnd)
      resolve()
    }
    const onEnd = (event) => {
      if (event.target === el) finish()
    }

    el.addEventListener('animationend', onEnd)
    setTimeout(finish, fallbackMs)
  })
}

/* ---------- Toast ---------- */
let toastEl = null
let toastTimer = null

export function kitToast(message, ms = 2400) {
  if (!document.body) return

  clearTimeout(toastTimer)
  if (toastEl) toastEl.remove()

  const el = document.createElement('div')
  el.className = 'kit-toast kit-rim'
  el.setAttribute('role', 'status')
  el.setAttribute('aria-live', 'polite')
  el.innerHTML = `<img src="${kitAsset('stickers/ghost-small.svg')}" alt="" width="26" height="26"><span dir="auto"></span>`
  el.querySelector('span').textContent = String(message)
  document.body.appendChild(el)
  toastEl = el

  toastTimer = setTimeout(async () => {
    el.classList.add('kit-out')
    await afterAnimation(el, 260)
    el.remove()
    if (toastEl === el) toastEl = null
  }, ms)
}

/* ---------- Dialog ---------- */
/* INFO: actions: [{ label, value, kind: 'filled' | 'danger' | 'neutral' | 'tonal', eyes }]
           Resolves with the chosen value, or `dismissValue` for scrim, Escape and back. */
export function kitDialog({ title, message = '', icon = 'info', tone = '', mono = false, wide = false, actions = [], dismissValue = false }) {
  return new Promise((resolve) => {
    const scrim = document.createElement('div')
    scrim.className = 'kit-scrim kit-dlg-scrim'
    scrim.innerHTML = `
      <div class="kit-dialog kit-rim ${wide ? 'kit-wide' : ''}" role="alertdialog" aria-modal="true">
        <div class="kit-dlg-ibox ${tone === 'danger' ? 'is-err' : ''}">${kitIcon(icon, 20)}</div>
        <h2 class="kit-dlg-title"></h2>
        ${mono ? '<pre class="kit-pre" dir="ltr"></pre>' : '<div class="kit-dlg-msg"></div>'}
        <div class="kit-dlg-acts">
          ${actions.map((action, i) => `<button type="button" class="kit-btn kit-lift ${action.kind ? `kit-btn--${action.kind}` : ''}" data-kit-act="${i}"><span></span></button>`).join('')}
        </div>
      </div>
    `

    const dialog = scrim.querySelector('.kit-dialog')
    const titleId = `kit-dlg-${Date.now()}`
    dialog.querySelector('.kit-dlg-title').id = titleId
    dialog.setAttribute('aria-labelledby', titleId)
    dialog.querySelector('.kit-dlg-title').textContent = title
    const body = dialog.querySelector(mono ? '.kit-pre' : '.kit-dlg-msg')
    body.textContent = message

    actions.forEach((action, i) => {
      const button = dialog.querySelector(`[data-kit-act="${i}"]`)
      button.querySelector('span').textContent = action.label
      if (action.eyes) button.insertAdjacentHTML('beforeend', kitEyes(action.eyes))
    })

    let closed = false
    const close = async (value) => {
      if (closed) return
      closed = true

      document.removeEventListener('keydown', onKey, true)
      scrim.classList.add('kit-out')
      resolve(value)

      await afterAnimation(scrim, 220)
      scrim.remove()
      if (previousFocus && previousFocus.focus) previousFocus.focus()
    }

    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        close(dismissValue)
      }
    }

    scrim.addEventListener('click', (event) => {
      const act = event.target.closest('[data-kit-act]')
      if (act) return close(actions[Number(act.getAttribute('data-kit-act'))].value)
      if (event.target === scrim) close(dismissValue)
    })

    const previousFocus = document.activeElement
    document.addEventListener('keydown', onKey, true)
    document.body.appendChild(scrim)
    dialog.querySelector('[data-kit-act]')?.focus({ preventScroll: true })
  })
}

export function kitConfirm({ title, message, confirm = 'OK', cancel = 'Cancel', danger = false, icon }) {
  return kitDialog({
    title,
    message,
    icon: icon || (danger ? 'alert' : 'info'),
    tone: danger ? 'danger' : '',
    actions: [
      { label: cancel, value: false, kind: 'neutral' },
      { label: confirm, value: true, kind: danger ? 'danger' : 'filled', eyes: 'look' }
    ]
  })
}

/* ---------- Sheet ---------- */
/* INFO: `el` is the sheet surface itself (fixed, scrollable). A shared scrim sits behind it;
           tapping it calls onDismiss. */
let sheetScrim = null

export async function kitSheetEnter(el, onDismiss) {
  if (!sheetScrim) {
    sheetScrim = document.createElement('div')
    sheetScrim.className = 'kit-scrim'
    sheetScrim.setAttribute('aria-hidden', 'true')
  }

  sheetScrim.classList.remove('kit-out')
  sheetScrim.onclick = () => onDismiss && onDismiss()
  el.before(sheetScrim)

  el.classList.add('kit-sheet')
  el.setAttribute('role', 'dialog')
  el.setAttribute('aria-modal', 'true')
  el.classList.remove('kit-out')
  el.classList.add('kit-in')
  el.style.display = 'block'
  el.scrollTop = 0

  await afterAnimation(el, 360)
  el.classList.remove('kit-in')
}

export async function kitSheetLeave(el) {
  el.classList.add('kit-out')
  if (sheetScrim) sheetScrim.classList.add('kit-out')

  await afterAnimation(el, 280)

  el.classList.remove('kit-out')
  el.style.display = 'none'
  if (sheetScrim) sheetScrim.remove()
}

/* ---------- Pages ---------- */
/* INFO: Marks a page as entering for ~0.6 s, so its sections and rows rise in one after another. */
export function kitEnter(el) {
  el.classList.remove('kit-entering')
  void el.offsetWidth
  el.classList.add('kit-entering')
  clearTimeout(el.kitEnterTimer)
  el.kitEnterTimer = setTimeout(() => el.classList.remove('kit-entering'), 700)
}

/* INFO: Direction aware swap: dir 1 = forward (next tab), -1 = back. Mirrored in RTL. */
export async function kitPageSwap(outEl, inEl, dir = 1) {
  const rtl = (root.getAttribute('dir') || '') === 'rtl'
  const dx = `${24 * dir * (rtl ? -1 : 1)}px`

  outEl.style.setProperty('--kit-dx', dx)
  outEl.classList.add('kit-pg-out')
  await afterAnimation(outEl, 240)
  outEl.classList.remove('kit-pg-out')
  outEl.style.display = 'none'

  inEl.style.setProperty('--kit-dx', dx)
  inEl.style.display = 'block'
  inEl.classList.add('kit-pg-in')
  kitEnter(inEl)
  afterAnimation(inEl, 360).then(() => inEl.classList.remove('kit-pg-in'))
}

/* ---------- Navigation pill ---------- */
export function kitNavSync(nav, animate = true) {
  if (!nav) return

  const ind = nav.querySelector('.kit-nav-ind')
  const current = nav.querySelector('.kit-nav-btn[aria-current="page"]')
  if (!ind || !current) return

  if (!animate) ind.classList.add('kit-noanim')

  ind.style.width = `${current.offsetWidth}px`
  ind.style.height = `${current.offsetHeight}px`
  ind.style.transform = `translate(${current.offsetLeft}px, ${current.offsetTop}px)`

  if (!animate) {
    void ind.offsetWidth
    ind.classList.remove('kit-noanim')
  }
}

/* ---------- Init ---------- */
export function kitInit(tool = {}) {
  Object.assign(cfg, tool, { storage: { ...cfg.storage, ...(tool.storage || {}) } })

  applyTheme()

  if (darkQuery) {
    const onChange = () => {
      if (kitGetMode() === 'system') applyTheme()
    }
    if (darkQuery.addEventListener) darkQuery.addEventListener('change', onChange)
    else if (darkQuery.addListener) darkQuery.addListener(onChange)
  }

  const start = () => {
    document.body.classList.add('kit-app')
    mountBackdrop()
    kitHydrate()

    new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === 'attributes') {
          kitHydrate()
          return
        }
        for (const node of record.addedNodes) {
          if (node.nodeType === 1) kitHydrate(node.parentNode || document)
          /* INFO: Text replaced inside an element: refresh the titles around it. */
          else if (node.nodeType === 3 && record.target.nodeType === 1) kitFullTitle(record.target.parentElement || document)
        }
      }
    }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: [ 'lang' ] })

    document.addEventListener('click', (event) => {
      if (!event.target.closest('[data-kit-mode-toggle]')) return

      kitHaptic()
      kitToggleDark()
    })

    const nav = document.querySelector('.kit-nav')
    if (nav) {
      kitNavSync(nav, false)
      window.addEventListener('resize', () => kitNavSync(nav, false))
    }
  }

  if (document.body) start()
  else document.addEventListener('DOMContentLoaded', start, { once: true })
}

/* ---------- Sub-pages ---------- */
/* INFO: Opening a sub-page moves forward (enters from the end side), going back reverses it.
           Both are mirrored in RTL by kitPageSwap. */
export function kitPushPage(fromEl, toEl) {
  return kitPageSwap(fromEl, toEl, 1)
}

export function kitPopPage(fromEl, toEl) {
  return kitPageSwap(fromEl, toEl, -1)
}

/* ---------- Text field ---------- */
/* INFO: Shows `message` as the field's inline error, or clears it when message is empty. */
export function kitFieldError(field, message) {
  if (!field) return

  const input = field.querySelector('.kit-input')
  let error = field.querySelector('.kit-field-error')
  if (!error) {
    error = document.createElement('span')
    error.className = 'kit-field-error'
    error.setAttribute('role', 'alert')
    field.appendChild(error)
  }

  if (message) {
    error.innerHTML = `${kitIcon('alert', 14)}<span></span>`
    error.lastElementChild.textContent = message
    field.classList.add('is-invalid')
    if (input) input.setAttribute('aria-invalid', 'true')
  } else {
    field.classList.remove('is-invalid')
    if (input) input.removeAttribute('aria-invalid')
  }
}

/* ---------- List editor ---------- */
/* INFO: el is a .kit-editor card. Only real entries are counted (no blank or "#" lines).
           labels: { count: (n) => string, clean: string, dirty: string }
           onSave(text) may return a promise; when it resolves (not false) the text becomes the saved state. */
export function kitEditor(el, { value = '', labels = {}, onSave } = {}) {
  const text = el.querySelector('.kit-editor-text')
  const count = el.querySelector('.kit-editor-count')
  const state = el.querySelector('.kit-editor-state')
  const save = el.querySelector('[data-kit-save]')
  const revert = el.querySelector('[data-kit-revert]')
  let saved = String(value)

  /* INFO: Counts real entries only: blank lines and "#" comment lines are skipped. */
  const lines = (str) => str.split('\n').filter((line) => {
    const trimmed = line.trim()

    return trimmed !== '' && !trimmed.startsWith('#')
  }).length
  const fit = () => {
    text.style.height = '0px'
    text.style.height = `${text.scrollHeight}px`
  }
  const render = () => {
    fit()
    const dirty = text.value !== saved
    el.setAttribute('data-dirty', String(dirty))
    if (count) count.textContent = labels.count ? labels.count(lines(text.value)) : String(lines(text.value))
    if (state) state.textContent = dirty ? (labels.dirty || '') : (labels.clean || '')
    if (save) save.disabled = !dirty
    if (revert) revert.disabled = !dirty
  }

  text.value = saved
  text.setAttribute('spellcheck', 'false')
  text.setAttribute('dir', 'ltr')
  text.addEventListener('input', render)
  /* INFO: Re-fit when the card becomes visible or changes width (wrapped lines). */
  if (window.ResizeObserver) {
    let lastWidth = 0
    new ResizeObserver(() => {
      if (text.clientWidth === lastWidth) return
      lastWidth = text.clientWidth
      fit()
    }).observe(text)
  }

  if (revert) revert.addEventListener('click', () => {
    kitHaptic()
    text.value = saved
    render()
  })

  if (save) save.addEventListener('click', async () => {
    kitHaptic()
    save.disabled = true
    const next = text.value
    let ok = true
    try {
      if (onSave) ok = (await onSave(next)) !== false
    } catch {
      ok = false
    }
    if (ok) saved = next
    render()
  })

  render()

  return {
    get value() { return text.value },
    set value(v) { saved = String(v); text.value = saved; render() },
    get dirty() { return text.value !== saved }
  }
}

/* ---------- Sticky banner ("reboot to apply") ---------- */
let stickyEl = null

/* INFO: Shows one banner above the nav. Calling it again replaces the text. Returns { hide }. */
export function kitSticky({ message, action, icon = 'rotate-ccw', onAction } = {}) {
  if (!stickyEl) {
    stickyEl = document.createElement('div')
    stickyEl.className = 'kit-sticky kit-rim'
    stickyEl.setAttribute('role', 'status')
    stickyEl.innerHTML = '<span class="kit-sticky-ico"></span><span class="kit-sticky-msg"><bdi></bdi></span><button type="button" class="kit-btn kit-lift"><span></span></button>'
    document.body.appendChild(stickyEl)
    document.body.classList.add('kit-has-sticky')
  }

  stickyEl.classList.remove('kit-out')
  stickyEl.querySelector('.kit-sticky-ico').innerHTML = kitIcon(icon, 20)
  stickyEl.querySelector('.kit-sticky-msg bdi').textContent = message || ''
  const button = stickyEl.querySelector('.kit-btn')
  button.hidden = !action
  button.querySelector('span').textContent = action || ''
  button.onclick = () => {
    kitHaptic()
    if (onAction) onAction()
  }

  return { hide: kitStickyHide }
}

export async function kitStickyHide() {
  const el = stickyEl
  if (!el) return

  stickyEl = null
  el.classList.add('kit-out')
  document.body.classList.remove('kit-has-sticky')
  await afterAnimation(el, 240)
  el.remove()
}

/* ---------- Checkbox list ---------- */
/* INFO: Values of the checked .kit-check inputs inside el. */
export function kitChecked(el) {
  return [...el.querySelectorAll('.kit-check:checked')].map((input) => input.value)
}

/* ---------- Language sheet ---------- */
/* INFO: languages: [{ code: 'ar_EG', name: 'العربية' }]. Resolves with the chosen code,
           or null when closed. Scrolls, so any number of languages fits. */
export function kitLanguageSheet({ title, closeLabel = 'Close', languages = [], current } = {}) {
  return new Promise((resolve) => {
    const sheet = document.createElement('div')
    sheet.innerHTML = `
      <div class="kit-sheet-head">
        <div class="kit-sheet-handle"></div>
        <div class="kit-sheet-bar">
          <h2 class="kit-sheet-title"></h2>
          <button type="button" class="kit-iconbtn" data-kit-close>${kitIcon('x', 18)}</button>
        </div>
      </div>
      <div class="kit-list kit-rim" role="radiogroup"></div>
    `
    sheet.querySelector('.kit-sheet-title').textContent = title || ''
    sheet.querySelector('[data-kit-close]').setAttribute('aria-label', closeLabel)
    sheet.setAttribute('aria-label', title || '')

    const list = sheet.querySelector('.kit-list')
    languages.forEach((lang) => {
      const row = document.createElement('div')
      row.className = 'kit-row kit-radio-row'
      row.setAttribute('role', 'radio')
      row.setAttribute('tabindex', '0')
      row.setAttribute('aria-checked', String(lang.code === current))
      row.setAttribute('data-code', lang.code)
      row.innerHTML = `
        <span class="kit-radio-code" dir="ltr"></span>
        <span class="kit-row-body"><span class="kit-row-title"><bdi></bdi></span><span class="kit-row-desc kit-mono" dir="ltr"></span></span>
        <span class="kit-radio">${kitIcon('check', 16)}</span>
      `
      row.querySelector('.kit-radio-code').textContent = lang.code.split(/[_-]/)[0]
      row.querySelector('.kit-row-title bdi').textContent = lang.name || lang.code
      row.querySelector('.kit-row-desc').textContent = lang.code
      list.appendChild(row)
    })

    let closed = false
    const close = async (value) => {
      if (closed) return
      closed = true
      document.removeEventListener('keydown', onKey, true)
      resolve(value)
      await kitSheetLeave(sheet)
      sheet.remove()
    }
    const pick = (row) => {
      kitHaptic()
      list.querySelectorAll('.kit-radio-row').forEach((r) => r.setAttribute('aria-checked', String(r === row)))
      setTimeout(() => close(row.getAttribute('data-code')), 160)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        close(null)
      }
    }

    sheet.addEventListener('click', (event) => {
      if (event.target.closest('[data-kit-close]')) return close(null)
      const row = event.target.closest('.kit-radio-row')
      if (row) pick(row)
    })
    sheet.addEventListener('keydown', (event) => {
      const row = event.target.closest('.kit-radio-row')
      if (row && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault()
        pick(row)
      }
    })

    document.addEventListener('keydown', onKey, true)
    document.body.appendChild(sheet)
    kitSheetEnter(sheet, () => close(null))
    const selected = list.querySelector('[aria-checked="true"]')
    if (selected) setTimeout(() => selected.scrollIntoView({ block: 'center' }), 320)
  })
}
