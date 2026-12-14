import { exec, toast } from './kernelsu.js'
import { STR } from './strings.js'
import { PAGES, LISTS } from './pages.js'
import {
  kitConfirm,
  kitEditor,
  kitFieldError,
  kitGetMode,
  kitHaptic,
  kitIcon,
  kitNavSync,
  kitPageSwap,
  kitPopPage,
  kitPushPage,
  kitSetMode,
  kitSticky,
  kitStickyHide,
  kitThemePicker,
  kitChecked
} from '../kit/kit.js'

const DATA = '/data/adb/nextsusfs'
const CONFIG = `${DATA}/config.sh`
const MODULE = '/data/adb/modules/nextsusfs'
const BACKUP = '/sdcard/Download/NextSUSFS'
/* INFO: "Reboot to apply" survives closing the WebUI. The marker file holds only the boot
           id of the boot it was written in, so it counts only until the next reboot. The
           items file holds one token per line (cfg:, list:, act:) and the bar names them
           in the language open now. act:import and act:reset replace the whole set. */
const PENDING_FILE = `${DATA}/webui_pending_reboot`
const PENDING_ITEMS = `${DATA}/webui_pending_items`
const BOOT_ID = '/proc/sys/kernel/random/boot_id'
let pendingTokens = new Set()

/* ---------- i18n (English + Arabic; English is the fallback) ---------- */
const LANG_KEY = '/NextSUSFS/language'
let langPref = 'system'
try { langPref = localStorage.getItem(LANG_KEY) || 'system' } catch (e) {}
let lang = langPref === 'system' ? (navigator.language || 'en').slice(0, 2) : langPref
if (!STR[lang]) lang = 'en'
const t = (k) => (STR[lang][k] ?? STR.en[k] ?? k)
const L = (o) => (o[lang] ?? o.en)
const t2 = (ar, en) => (lang === 'ar' ? ar : en)

function applyI18n() {
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.getAttribute('data-i18n')) })
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria'))) })
}

/* ---------- helpers ---------- */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const $ = (id) => document.getElementById(id)
/* INFO: In Arabic text, Latin runs such as /data, ro.modversion or test-keys are wrapped in
           <bdi dir="ltr"> so the bidi algorithm cannot move their slashes or dots to the
           wrong end. English text is only escaped. */
const LTR_RUN = /[!-~≥≤]+(?: [!-~≥≤]+)*/g
const RTL_CHAR = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/
function trimRun(run) {
  let end = run.length
  while (end > 0 && /[.,:;!?]/.test(run[end - 1])) end--
  if (end > 0 && run[end - 1] === ')' && !run.slice(0, end).includes('(')) end--
  let start = run[0] === '(' && !run.slice(0, end).includes(')') ? 1 : 0
  // A bracket whose partner lies outside the run (in the Arabic text) stays outside the
  // isolate too, or the pair gets split and the brackets mirror wrongly.
  const open = run.lastIndexOf('(', end - 1)
  if (open >= start && !run.slice(open, end).includes(')')) end = open
  const close = run.slice(start, end).indexOf(')')
  if (close >= 0 && !run.slice(start, start + close).includes('(')) start += close + 1
  while (end > start && run[end - 1] === ' ') end--
  while (start < end && run[start] === ' ') start++
  return [start, end]
}
function rich(text) {
  const str = String(text ?? '')
  if (lang !== 'ar' || !RTL_CHAR.test(str)) return esc(str)
  let html = '', last = 0
  for (const m of str.matchAll(LTR_RUN)) {
    const [s, e] = trimRun(m[0])
    const run = m[0].slice(s, e)
    if (!/[A-Za-z/]/.test(run)) continue
    // short runs such as "(uid ≥ 10000)" never break across lines
    html += esc(str.slice(last, m.index + s)) + `<bdi dir="ltr"${run.length <= 24 ? ' class="ns_nb"' : ''}>${esc(run)}</bdi>`
    last = m.index + e
  }
  return html + esc(str.slice(last))
}

async function out(cmd) { const r = await exec(cmd); return r.errno === 0 ? r.stdout.trim() : '' }
async function exists(path) { return (await exec(`test -e "${path}"`)).errno === 0 }
// UTF-8 safe base64, so file contents never pass through shell quoting
const b64 = (s) => btoa(unescape(encodeURIComponent(s)))
// Strip zero-width and bidirectional marks (U+200B-200F, U+202A-202E, U+2066-2069, BOM)
// that an Arabic/RTL keyboard can slip in before a path, then trim. String.trim() leaves
// these format characters, so without this a line that looks like "/path" fails the "/"
// check and would be written with a stray byte the kernel cannot match.
const cleanLine = (s) => s.replace(/[​-‏‪-‮⁦-⁩﻿]/g, '').trim()
// A redirect line is "<path> <new path> <scope 0-4>"; 'pkg' lists take a package name,
// 'name' lists a file/folder name or shell pattern (no /); other lists one path per line
const PKG_RE = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)+$/
const listLineOk = (kind, s) => {
  if (kind === 'redirect') return /^\/\S+\s+\/\S+\s+[0-4]$/.test(s)
  if (kind === 'pkg') return PKG_RE.test(s)
  if (kind === 'name') return /^[^/\u0000-\u001f\u007f]+$/.test(s)
  return s.startsWith('/')
}
const BAD_KEY = { redirect: 'list.badredirect', pkg: 'list.badpkg', name: 'list.badname' }
// Line counts read "3 paths", "3 apps" or "3 names" depending on the list
const countText = (l, n) => t((l.kind === 'pkg' ? 'list.countpkg' : l.kind === 'name' ? 'list.countname' : 'list.count') + (Number(n) === 1 ? '1' : '')).replace('%s', n)
// Lists of paths the module hides; the package and name lists are settings, not hidden paths
const isPathList = (l) => l.kind !== 'pkg' && l.kind !== 'name'
const countLines = (text) => text.split('\n').filter((s) => s.trim() && !s.trim().startsWith('#')).length

/* INFO: Kit icon names for the hiding pages, lists and tools. */
const PAGE_ICON = { paths: 'folder', rom: 'smartphone', kernel: 'cpu', props: 'layers', ksu: 'shield', dev: 'code', display: 'palette' }
const LIST_ICON = {
  'custom_sus_path.txt': 'folder', 'custom_sus_path_loop.txt': 'refresh-ccw', 'custom_sus_map.txt': 'eye-off',
  'custom_kernel_umount.txt': 'cpu', 'custom_open_redirect.txt': 'git-fork', 'custom_sus_kstat.txt': 'clock',
  'custom_sus_path_uid_filter.txt': 'users', 'hide_non_standard_sdcard_paths_exceptions.txt': 'folder',
  'hide_data_local_tmp_exceptions.txt': 'folder', 'remove_sus_dir_sdcard_android_data_media_obb.txt': 'bin',
}
const SPECIAL_ICON = { features: 'bolt', lists: 'type', logs: 'terminal', backup: 'download', scan: 'search' }

/* INFO: Tone classes for badges and icon boxes. */
const TONE = { ok: '', warn: 'is-warn', err: 'is-err', mute: 'is-mute' }

/* INFO: One list row. href makes it a link to another route (with a chevron). */
function row({ icon, iconTone = '', title, titleHTML, desc, descHTML, badge, badgeTone = '', badgeLtr = false, href, id, attrs = '', end = '' }) {
  const tag = href || id ? 'button type="button"' : 'div'
  return `<${tag} class="kit-row" ${href ? `data-href="${href}"` : ''} ${id ? `id="${id}"` : ''} ${attrs}>` +
    (icon ? `<span class="kit-ibox ${TONE[iconTone] ?? ''}">${kitIcon(icon)}</span>` : '') +
    `<span class="kit-row-body"><span class="kit-row-title">${titleHTML ?? rich(title)}</span>` +
    (descHTML || desc ? `<span class="kit-row-desc">${descHTML ?? rich(desc)}</span>` : '') + '</span>' +
    (badge !== undefined && badge !== '' ? `<span class="kit-badge ${TONE[badgeTone] ?? ''}"${badgeLtr ? ' dir="ltr"' : ''}>${badgeLtr ? esc(badge) : `<bdi>${esc(badge)}</bdi>`}</span>` : '') +
    end +
    (href ? kitIcon('chevron-right', 18, 'kit-chev') : '') +
    `</${href || id ? 'button' : 'div'}>`
}

function banner({ tone, title, desc, button, buttonId }) {
  return `<div class="kit-banner kit-rim ${tone === 'warn' ? 'is-warn' : ''}" role="status">` +
    `${kitIcon(tone === 'warn' ? 'alert' : 'circle-x', 20)}` +
    `<span style="flex: 1; min-width: 0;"><b>${esc(title)}</b>${rich(desc)}` +
    (button ? `<span class="kit-btns" style="margin-top: 10px;"><button type="button" class="kit-btn kit-btn--filled" id="${buttonId}">${esc(button)}</button></span>` : '') +
    '</span></div>'
}

/* ---------- config ---------- */
let cfg = {}
async function loadConfig() {
  cfg = {}
  const raw = await out(`cat ${CONFIG}`)
  raw.split('\n').forEach((line) => {
    const i = line.indexOf('=')
    if (i > 0 && !line.startsWith('#')) cfg[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^'(.*)'$/, '$1')
  })
}
// value is either 0/1 or a string already checked against the item's pattern (no quotes, |, $, `)
async function setConfig(key, value, quoted) {
  const v = quoted ? `'${value}'` : value
  const r = await exec(`f=${CONFIG}; if grep -q '^${key}=' "$f"; then sed -i "s|^${key}=.*|${key}=${v}|" "$f"; else echo "${key}=${v}" >> "$f"; fi`)
  if (r.errno === 0) { cfg[key] = String(value); await markPending(`cfg:${key}`) }
  return r.errno === 0
}
const isOn = (key) => cfg[key] === '1'
// Custom-ROM-only pages stay hidden on a stock ROM (their settings are kept but never applied)
const visiblePages = () => PAGES.filter((p) => !p.onlyCustom || rom.type === 'custom')
const toggles = (page) => page.items.filter((i) => !i.type)

/* ---------- pending reboot ---------- */
function pendingLabel(token) {
  const i = token.indexOf(':')
  const kind = token.slice(0, i)
  const id = token.slice(i + 1)
  if (kind === 'cfg') {
    const item = PAGES.flatMap((p) => p.items).find((it) => it.key === id)
    return item ? L(item)[0] : id
  }
  if (kind === 'list') {
    const list = LISTS.find((l) => l.file === id)
    return list ? L(list)[0] : id
  }
  if (token === 'act:import') return t('backup.import')
  if (token === 'act:reset') return t('backup.reset')
  return id || token
}
function pendingMessage() {
  const labels = [...pendingTokens].map(pendingLabel).filter(Boolean)
  if (!labels.length) return t('pending.title')
  const sep = lang === 'ar' ? '، ' : ', '
  const head = labels.slice(0, 3).join(sep)
  const extra = labels.length - 3
  const summary = extra > 0 ? head + (lang === 'ar' ? `، و${extra} غيرها` : `, +${extra}`) : head
  return t('pending.detail').replace('%s', summary)
}
function showPending() {
  kitSticky({ message: pendingMessage(), action: t('pending.reboot'), icon: 'rotate-ccw', onAction: reboot })
}
/* INFO: replace drops earlier names: a restore or reset supersedes them. Writes run
           one after another, so a loop of setConfig calls cannot leave an older token
           file behind. */
let pendingWrite = Promise.resolve()
async function markPending(token, { replace = false } = {}) {
  if (replace) pendingTokens = new Set()
  if (token) pendingTokens.add(token)
  const text = pendingTokens.size ? `${[...pendingTokens].join('\n')}\n` : ''
  showPending()
  const job = pendingWrite.catch(() => {}).then(async () => {
    await exec(`echo '${b64(text)}' | base64 -d > ${PENDING_ITEMS}`)
    await exec(`cat ${BOOT_ID} > ${PENDING_FILE}`)
  })
  pendingWrite = job
  await job
}
/* INFO: The marker counts only while its boot id is the current one: after a reboot both
           files are stale and removed. Tokens are named in the language open now. */
async function restorePending() {
  const [saved, now] = await Promise.all([out(`cat ${PENDING_FILE} 2>/dev/null`), out(`cat ${BOOT_ID}`)])
  if (!saved) return
  if (now && saved === now) {
    const raw = await out(`cat ${PENDING_ITEMS} 2>/dev/null`)
    pendingTokens = new Set(raw.split('\n').map((s) => s.trim()).filter(Boolean))
    showPending()
  } else {
    pendingTokens = new Set()
    exec(`rm -f ${PENDING_FILE} ${PENDING_ITEMS}`)
  }
}

function confirmBox(title, message, { danger = false, confirm } = {}) {
  return kitConfirm({ title, message, confirm: confirm || t('dlg.ok'), cancel: t('dlg.cancel'), danger })
}
async function reboot() {
  if (await confirmBox(t('reboot.confirm'), t('reboot.confirmd'), { danger: true, confirm: t('pending.reboot') })) {
    kitStickyHide()
    exec('/system/bin/svc power reboot || /system/bin/reboot')
  }
}

function copyText(text, message = t('logs.copied')) {
  const done = () => toast(message)
  const fallback = () => {
    const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'
    document.body.appendChild(ta); ta.select()
    try { document.execCommand('copy'); done() } catch (e) {}
    ta.remove()
  }
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, fallback)
  else fallback()
}

/* ---------- kernel ---------- */
/* SuSFS features the kernel can report. `cfg` are the tokens `susfs show enabled_features`
   prints: newer kernels use the full CONFIG_KSU_SUSFS_* name (loadKernel() strips the prefix
   and upper-cases, so only the suffix is matched), older/stub output uses the short name — both
   forms are listed so either matches. */
const FEATURES = [
  { key: 'sus_path', cfg: ['SUS_PATH'] },
  { key: 'sus_mount', cfg: ['SUS_MOUNT'] },
  { key: 'sus_map', cfg: ['SUS_MAP'] },
  { key: 'sus_kstat', cfg: ['SUS_KSTAT'] },
  { key: 'spoof_uname', cfg: ['SPOOF_UNAME'] },
  { key: 'open_redirect', cfg: ['OPEN_REDIRECT'] },
  { key: 'try_umount', cfg: ['TRY_UMOUNT'] },
  { key: 'hide_symbols', cfg: ['HIDE_KSU_SUSFS_SYMBOLS', 'HIDE_SYMBOLS'] },
  { key: 'spoof_cmdline', cfg: ['SPOOF_CMDLINE_OR_BOOTCONFIG', 'SPOOF_CMDLINE'] },
  { key: 'enable_log', cfg: ['ENABLE_LOG'] },
]
const featOn = (f) => f.cfg.some((c) => kernel.enabled.has(c))
const featCount = () => FEATURES.filter(featOn).length
let kernel = { version: '', enabled: new Set(), state: 'unknown' }
// Written by post-fs-data from the real props, before NextSUSFS hides the ROM's traces
let rom = { type: '', name: '' }
const ROM_NAMES = {
  lineage: 'LineageOS', crdroid: 'crDroid', evolution: 'Evolution X', pixelos: 'PixelOS', axion: 'AxionOS',
  infinity: 'Infinity X', rising: 'RisingOS', derpfest: 'DerpFest', graphene: 'GrapheneOS', calyx: 'CalyxOS',
  matrixx: 'Project Matrixx', aospa: 'Paranoid Android', yaap: 'YAAP', bliss: 'Bliss OS', havoc: 'Havoc-OS',
  alphadroid: 'AlphaDroid', lmodroid: 'LMODroid', mistos: 'MistOS', lunaris: 'LunarisAOSP', halcyon: 'Halcyon',
  lumine: 'Lumine', clover: 'Clover',
}
// Short ROM name for the hero chip and device row (just "LineageOS", not "Custom ROM · LineageOS")
const romShort = () => rom.type === 'custom'
  ? (rom.name ? (ROM_NAMES[rom.name] || rom.name) : t('rom.custom'))
  : rom.type === 'stock' ? t('rom.stock') : ''

async function loadKernel() {
  /* INFO: The four reads are independent, so they go out at once. */
  const [state, version, raw, romType] = await Promise.all([
    out(`cat ${DATA}/kernel_state`), out('susfs show version'), out('susfs show enabled_features'), out(`cat ${DATA}/rom_type`),
  ])
  kernel.state = state || 'unknown'
  kernel.version = version
  kernel.enabled = new Set(raw.split('\n').map((s) => s.trim().replace(/^CONFIG_KSU_SUSFS_/, '').toUpperCase()).filter(Boolean))
  rom = { type: '', name: '' }
  ;romType.split('\n').forEach((line) => {
    const [k, v = ''] = line.split('=')
    if (k === 'type' || k === 'name') rom[k] = v.trim()
  })
}

let moduleVersion = ''
async function loadVersion() {
  moduleVersion = (await out(`cat ${MODULE}/module.prop`)).split('\n').find((l) => l.startsWith('version='))?.split('=')[1] || ''
  document.querySelectorAll('[data-app-sub]').forEach((el) => { el.textContent = moduleVersion ? `NextSUSFS ${moduleVersion}` : 'NextSUSFS' })
}

/* ---------- home ---------- */
function heroState(safeMode) {
  const { state, version } = kernel
  // Hiding was skipped this boot. The short line stays in the hero; the long warning
  // and the reboot button live in the Safe Mode bar, not a second banner.
  if (safeMode) return { cls: 'warn', title: t('safe.title'), desc: t('k.skipped') }
  // The live version wins over the saved state, which can be from an older boot
  if (version.startsWith('v2')) return { cls: 'ok', title: t('mode.working'), desc: t('home.active') }
  if (version.startsWith('v1')) return { cls: 'warn', title: t('mode.old'), desc: t('desc.old') }
  if (state === 'no_kernel' || (!version && state !== 'ok')) return { cls: 'err', title: t('mode.nokernel'), desc: t('desc.nokernel') }
  if (state === 'old' || version.startsWith('v1')) return { cls: 'warn', title: t('mode.old'), desc: t('desc.old') }
  if (version.startsWith('v2')) return { cls: 'ok', title: t('mode.working'), desc: t('home.active') }
  return { cls: 'warn', title: t('mode.unknown'), desc: t('desc.reboot') }
}

let deviceRows = []
/* INFO: Home's own reads do not depend on the config or the kernel state, so refresh()
           starts them together with those reads; renderHome() then uses that pass. */
let homeData = null
const HOME_CMDS = [
  'getprop ro.product.manufacturer', 'getprop ro.product.model', 'getprop ro.build.version.release',
  'getprop ro.build.version.sdk', 'getprop ro.product.cpu.abi', 'uname -r',
  'getprop ro.build.version.security_patch', 'susfs show variant', 'getenforce',
]
/* INFO: Device props, SuSFS variant, SELinux mode, the Safe Mode marker and every custom
           list's line count come from one shell, one value per line, instead of about 20
           commands. Without a root shell (browser preview) it falls back to one read each. */
async function readHomeData() {
  const script = [
    ...HOME_CMDS.map((c) => `echo "$(${c} 2>/dev/null | head -n 1)"`),
    `[ -e ${DATA}/safe_mode ] && echo 1 || echo 0`,
    ...LISTS.map((l) => `f=${DATA}/${l.file}; if [ -f "$f" ]; then awk '!/^[[:space:]]*(#|$)/ {n++} END {print n + 0}' "$f"; else echo 0; fi`),
  ].join('\n')
  const lines = (await exec(script)).stdout?.replace(/\n$/, '').split('\n') || []
  if (lines.length === HOME_CMDS.length + 1 + LISTS.length) {
    return [
      ...lines.slice(0, HOME_CMDS.length).map((s) => s.trim()),
      lines[HOME_CMDS.length].trim() === '1',
      ...lines.slice(HOME_CMDS.length + 1).map((s) => parseInt(s, 10) || 0),
    ]
  }
  return Promise.all([
    ...HOME_CMDS.map((c) => out(c)),
    exists(`${DATA}/safe_mode`),
    ...LISTS.map((l) => out(`cat ${DATA}/${l.file} 2>/dev/null`).then(countLines)),
  ])
}

async function renderHome() {
  const pending = homeData || readHomeData()
  homeData = null
  const [man, model, rel, sdk, arch, kver, patch, variant, selinux, safeMode, ...listCounts] = await pending
  const { version } = kernel
  const { cls, title, desc } = heroState(safeMode)
  const enforcing = /enforc/i.test(selinux)
  const hiddenPaths = listCounts.reduce((a, b, i) => a + (isPathList(LISTS[i]) ? b : 0), 0)
  const protPages = visiblePages().filter((p) => p.id !== 'display')
  const protectionsOn = protPages.reduce((s, p) => s + toggles(p).filter((i) => isOn(i.key)).length, 0)

  // hero: title, subtitle, chips and (wide screens) the stat trio
  const icons = { ok: 'circle-check', warn: 'alert', err: 'circle-x' }
  $('hero').setAttribute('data-status', cls === 'ok' ? 'ok' : cls === 'warn' ? 'partial' : 'down')
  $('hero_title').innerHTML = `${kitIcon(icons[cls], 22)}<span>${esc(title)}</span>`
  $('hero_sub').innerHTML = rich(desc)
  $('hero_chips').innerHTML =
    (version ? `<span class="kit-hero-chip" dir="ltr" translate="no">SuSFS ${esc(version)}</span>` : '') +
    (variant ? `<span class="kit-hero-chip" translate="no"><bdi>${esc(variant)}</bdi></span>` : '') +
    (rom.type ? `<span class="kit-hero-chip"><bdi>${esc(romShort())}</bdi></span>` : '')
  $('hero_stats').innerHTML = [
    [t('home.statfeat'), `${featCount()}/${FEATURES.length}`],
    [t('home.staton'), String(protectionsOn)],
    [t('home.statpaths'), String(hiddenPaths)],
  ].map(([l, n]) => `<span class="kit-hero-chip"><span>${esc(l)}</span><b dir="ltr" class="kit-num">${esc(n)}</b></span>`).join('')

  renderSuggestions()

  // banner only for problems, never for a user choice. Safe Mode already has its own bar.
  $('banner').innerHTML = !safeMode && cls !== 'ok' ? banner({ tone: cls, title, desc }) : ''

  // Boot-loop protection: if the module skipped hiding this boot, warn and offer a retry.
  $('safebar').innerHTML = safeMode ? banner({ tone: 'warn', title: t('safe.title'), desc: t('safe.desc'), button: t('safe.reboot'), buttonId: 'safebar_btn' }) : ''
  if (safeMode) $('safebar_btn').addEventListener('click', reboot)

  // KERNEL: SuSFS state, feature count, SELinux mode, boot-loop state
  // Safe Mode: the kernel may still be v2, but hiding did not run, so this row is not "active".
  const susfsState = safeMode ? ['safemode', 'warn'] : version.startsWith('v2') ? ['active', 'ok'] : version.startsWith('v1') ? ['old', 'warn'] : ['none', 'err']
  $('kernel_cards').innerHTML =
    row({ icon: 'shield', iconTone: susfsState[1] === 'ok' ? '' : susfsState[1], title: t('k.susfs'),
      descHTML: version ? `<bdi dir="ltr">${esc(version + (variant ? ` · ${variant}` : ''))}</bdi>` : '—',
      badge: t('k.' + susfsState[0]), badgeTone: susfsState[1] }) +
    row({ icon: 'bolt', title: t('k.features'), desc: t('k.caps'), badge: `${featCount()} / ${FEATURES.length}`, badgeLtr: true, href: '#hiding/features' }) +
    row({ icon: 'cpu', iconTone: enforcing ? '' : 'warn', title: t('k.selinux'), desc: t(isOn('config_enable_avc_log_spoofing') ? 'k.avc' : 'k.avcoff'),
      badge: t(enforcing ? 'k.enforcing' : 'k.permissive'), badgeTone: enforcing ? 'ok' : 'warn' }) +
    row({ icon: 'power', iconTone: safeMode ? 'warn' : '', title: t('k.boot'), desc: t(safeMode ? 'k.skipped' : 'k.noloop'),
      badge: t(safeMode ? 'k.safemode' : 'k.safe'), badgeTone: safeMode ? 'warn' : 'ok' })

  // PROTECTION: one row per visible hiding page (not the Display extras page)
  $('protection_cards').innerHTML = protPages.map((p) => {
    const tg = toggles(p)
    const on = tg.filter((i) => isOn(i.key)).length
    return row({ icon: PAGE_ICON[p.id], title: L(p.t), desc: L(p.d), badge: `${on}/${tg.length}`, badgeLtr: true, badgeTone: on ? 'ok' : 'mute', href: `#hiding/${p.id}` })
  }).join('')

  // YOUR LISTS: the non-empty custom lists with their line counts
  const filled = LISTS.map((l, i) => [l, listCounts[i]]).filter(([, n]) => n > 0)
  $('lists_card').innerHTML = filled.length
    ? filled.map(([l, n]) => row({ icon: LIST_ICON[l.file] || 'type', title: L(l)[0], descHTML: `<span class="kit-mono kit-ellipsis" dir="ltr" title="${esc(l.file)}">${esc(l.file)}</span>`,
        badge: countText(l, n), badgeTone: 'mute', href: '#hiding/lists' })).join('')
    : row({ icon: 'type', iconTone: 'mute', title: t('page.lists'), desc: t('page.listsd'), href: '#hiding/lists' })

  // DEVICE: one aligned line per value, with a Copy action in the section header
  deviceRows = [
    [t('dev.model'), [man, model].filter(Boolean).join(' '), false],
    [t('dev.android'), rel ? `${rel}${sdk ? ` · SDK ${sdk}` : ''}` : '', true],
    [t('dev.patch'), patch, true],
    [t('dev.kernel'), kver, true],
    [t('dev.selinux'), selinux ? (enforcing ? t('k.enforcing') : t('k.permissive')) : '', true],
    [t('dev.abi'), arch, true],
    [t('dev.rom'), romShort(), false],
    [t('dev.susfs'), version || '—', true],
    [t('dev.boot'), safeMode ? t('k.safemode') : t('k.safe'), false],
  ].filter(([, v]) => v)
  $('device').innerHTML = deviceRows.map(([k, v, ltr]) =>
    `<div class="kit-kv-row"><span class="kit-kv-k">${esc(k)}</span><span class="kit-kv-v"${ltr ? ' dir="ltr"' : ''} translate="no" title="${esc(v)}"><bdi>${esc(v)}</bdi></span></div>`).join('')

  // TOOLS: quick links to logs, backup, trace check and a reboot action
  $('tools_cards').innerHTML =
    row({ icon: 'terminal', title: t('ht.bootlog'), desc: t('ht.bootlogd'), href: '#hiding/logs' }) +
    row({ icon: 'download', title: t('ht.backup'), desc: t('ht.backupd'), href: '#hiding/backup' }) +
    row({ icon: 'search', title: t('ht.trace'), desc: t('ht.traced'), href: '#hiding/scan' }) +
    row({ icon: 'power', iconTone: 'err', title: t('ht.reboot'), desc: t('ht.rebootd'), id: 'tool_reboot' })
  $('tool_reboot').addEventListener('click', reboot)
}

/* ---------- custom ROM suggestions ----------
   Only on a custom ROM, only options that are still off, never applied without the user
   picking them and pressing the button. "Later" hides the card for this ROM. */
const SUGGEST_KEY = '/NextSUSFS/romSuggestDismissed'
function suggestedItems() {
  const keys = ['config_clean_build_identity', 'config_hide_custom_rom_paths', 'config_rom_props']
  if (rom.name === 'lineage') keys.push('config_hide_lineage_strings')
  const all = PAGES.flatMap((p) => p.items)
  return keys.map((k) => all.find((i) => i.key === k)).filter((i) => i && !isOn(i.key))
}
function renderSuggestions() {
  const box = $('suggest')
  let dismissed = ''
  try { dismissed = localStorage.getItem(SUGGEST_KEY) || '' } catch (e) {}
  const items = rom.type === 'custom' ? suggestedItems() : []
  if (!items.length || dismissed === (rom.name || 'custom')) { box.innerHTML = ''; return }
  const name = ROM_NAMES[rom.name] || rom.name || t('rom.custom')
  box.innerHTML = `<section class="kit-sec ns_sug">` +
    `<div class="kit-list kit-rim kit-checklist" id="sug_list">` +
    `<div class="kit-row"><span class="kit-ibox">${kitIcon('smartphone')}</span><span class="kit-row-body">` +
    `<span class="kit-row-title">${esc(t('sug.title')).replace('%s', `<bdi>${esc(name)}</bdi>`)}</span>` +
    `<span class="kit-row-desc">${rich(t('sug.desc'))}</span></span></div>` +
    items.map((i) => {
      const [title, desc] = L(i)
      return `<label class="kit-row kit-check-row"><input type="checkbox" class="kit-check" value="${i.key}">` +
        `<span class="kit-row-body"><span class="kit-row-title">${rich(title)}</span><span class="kit-row-desc">${rich(desc)}</span></span></label>`
    }).join('') +
    `<div class="kit-row"><span class="kit-btns" style="flex: 1;"><button type="button" class="kit-btn kit-btn--filled kit-lift" id="sug_apply"></button>` +
    `<button type="button" class="kit-btn kit-btn--outline" id="sug_later">${esc(t('sug.later'))}</button></span></div>` +
    `</div></section>`
  const list = $('sug_list')
  const apply = $('sug_apply')
  const update = () => {
    const n = kitChecked(list).length
    apply.textContent = t('sug.apply').replace('%s', n)
    apply.disabled = n === 0
  }
  list.addEventListener('change', update)
  update()
  apply.addEventListener('click', async () => {
    const picked = kitChecked(list)
    if (!picked.length) return
    for (const key of picked) await setConfig(key, '1')
    toast(t('sug.applied'))
    renderSuggestions()
  })
  $('sug_later').addEventListener('click', () => {
    try { localStorage.setItem(SUGGEST_KEY, rom.name || 'custom') } catch (e) {}
    box.innerHTML = ''
  })
}

/* ---------- hiding hub ---------- */
function renderHub() {
  $('hub_hiding').innerHTML =
    row({ icon: SPECIAL_ICON.features, title: t('page.features'), desc: t('page.featuresd'), badge: `${featCount()}/${FEATURES.length}`, badgeLtr: true, badgeTone: 'mute', href: '#hiding/features' }) +
    visiblePages().map((p) => {
      const tg = toggles(p); const on = tg.filter((i) => isOn(i.key)).length
      return row({ icon: PAGE_ICON[p.id], title: L(p.t), desc: L(p.d), badge: `${on}/${tg.length}`, badgeLtr: true, badgeTone: on ? 'ok' : 'mute', href: `#hiding/${p.id}` })
    }).join('')
  $('hub_manage').innerHTML =
    row({ icon: SPECIAL_ICON.scan, title: t('page.scan'), desc: t('page.scand'), href: '#hiding/scan' }) +
    row({ icon: SPECIAL_ICON.lists, title: t('page.lists'), desc: t('page.listsd'), href: '#hiding/lists' }) +
    row({ icon: SPECIAL_ICON.logs, title: t('page.logs'), desc: t('page.logsd'), href: '#hiding/logs' }) +
    row({ icon: SPECIAL_ICON.backup, title: t('page.backup'), desc: t('page.backupd'), href: '#hiding/backup' })
}

/* ---------- single pages ---------- */
function switchRow(key, title, desc, warn, isNew, icon) {
  return `<label class="kit-row">` +
    (icon ? `<span class="kit-ibox">${kitIcon(icon)}</span>` : '') +
    `<span class="kit-row-body"><span class="kit-row-title">${isNew ? `<span class="kit-tag">${esc(t('new'))}</span>` : ''}${rich(title)}</span>` +
    (desc ? `<span class="kit-row-desc">${rich(desc)}</span>` : '') +
    (warn ? `<span class="kit-row-desc ns_warn">${kitIcon('alert', 14)}<span>${rich(warn)}</span></span>` : '') + '</span>' +
    `<span class="kit-switch"><input type="checkbox" role="switch" aria-label="${esc(title)}" data-key="${key}" ${isOn(key) ? 'checked' : ''}>` +
    `<span class="kit-switch-track"><span class="kit-switch-thumb">${kitIcon('check', 12)}</span></span></span></label>`
}
function bindSwitches(root) {
  root.querySelectorAll('input[data-key]').forEach((input) => {
    input.addEventListener('change', async () => {
      kitHaptic()
      const ok = await setConfig(input.getAttribute('data-key'), input.checked ? '1' : '0')
      if (!ok) { input.checked = !input.checked; toast(t('save.failed')) }
    })
  })
}

function setPageHead(title, sub) {
  $('page_title').textContent = title
  $('page_sub').innerHTML = rich(sub || '')
}

function renderConfigPage(page) {
  const body = $('page_body')
  setPageHead(L(page.t), L(page.d))
  let html = page.note ? `<p class="ns_note is-top ns_warn">${rich(L(page.note))}</p>` : ''
  html += '<div class="kit-list kit-rim">' + page.items.map((item) => {
    const [title, desc, warn] = L(item)
    if (!item.type) return switchRow(item.key, title, desc, warn, item.isNew)
    const val = cfg[item.key] ?? item.dflt
    return `<label class="kit-field" data-field="${item.key}"><span class="kit-field-label">${rich(title)}</span>` +
      `<span class="kit-field-box"><input class="kit-input kit-mono" dir="ltr" spellcheck="false" autocomplete="off" data-text="${item.key}" value="${esc(val)}" placeholder="${esc(item.dflt)}">` +
      `<button type="button" class="kit-btn kit-btn--tonal" data-save="${item.key}">${esc(t('text.save'))}</button></span>` +
      `<span class="kit-field-hint">${rich(desc)}</span></label>`
  }).join('') + '</div>'
  // Properties page: a button that puts spoofed properties back to their real values now.
  if (page.id === 'props') {
    html += `<section class="kit-sec" style="margin-top: 12px;"><div class="kit-list kit-rim">` +
      row({ icon: 'rotate-ccw', title: t('props.restore'), desc: t('props.restoredesc'), id: 'prop_restore', end: kitIcon('chevron-right', 18, 'kit-chev') }) +
      '</div></section>'
  }
  body.innerHTML = html
  if (page.id === 'props') {
    $('prop_restore').addEventListener('click', async () => {
      await exec(`. ${MODULE}/utils.sh; restore_original_props`)
      toast(t('props.restored'))
    })
  }
  bindSwitches(body)
  body.querySelectorAll('[data-save]').forEach((btn) => btn.addEventListener('click', async (e) => {
    e.preventDefault()
    const key = btn.getAttribute('data-save')
    const item = page.items.find((i) => i.key === key)
    const field = body.querySelector(`[data-field="${key}"]`)
    const input = body.querySelector(`[data-text="${key}"]`)
    const v = input.value.trim()
    if (!item.pattern.test(v)) { kitFieldError(field, t('text.invalid')); toast(t('text.invalid')); return }
    kitFieldError(field, '')
    toast(t((await setConfig(key, v, true)) ? 'pending.title' : 'save.failed'))
  }))
  body.querySelectorAll('[data-text]').forEach((input) => input.addEventListener('input', () => kitFieldError(input.closest('.kit-field'), '')))
}

function renderFeaturesPage() {
  setPageHead(t('page.features'), t('page.featuresd'))
  $('page_body').innerHTML =
    `<p class="ns_note is-top">${rich(t('page.featuresnote'))}</p>` +
    '<div class="kit-list kit-rim">' + FEATURES.map((f) => {
      const on = featOn(f)
      return row({ icon: on ? 'circle-check' : 'circle-x', iconTone: on ? '' : 'mute', title: t('f.' + f.key),
        descHTML: `<span class="kit-mono" dir="ltr">${esc(f.key)}</span>`, badge: on ? t('on') : t('off'), badgeTone: on ? 'ok' : 'mute' })
    }).join('') + '</div>'
}

async function renderListsPage() {
  const body = $('page_body')
  setPageHead(t('page.lists'), t('page.listsd'))
  const contents = await Promise.all(LISTS.map((l) => out(`cat ${DATA}/${l.file} 2>/dev/null`)))
  body.innerHTML =
    `<p class="ns_note is-top">${rich(t('page.listsnote'))}</p><div class="kit-grid">` +
    LISTS.map((l, i) => {
      const [title, desc, hint, warn] = L(l)
      return `<section class="kit-sec"><div class="kit-card kit-editor kit-rim" data-editor="${i}">` +
        `<div class="kit-editor-head"><span class="kit-ibox ${l.destructive ? 'is-err' : ''}">${kitIcon(LIST_ICON[l.file] || 'type')}</span>` +
        `<span class="kit-row-body"><span class="kit-row-title">${rich(title)}</span><span class="kit-row-desc">${rich(desc)}</span>` +
        (hint ? `<span class="kit-row-desc ns_hint">${rich(hint)}</span>` : '') +
        (warn ? `<span class="kit-row-desc ns_warn">${kitIcon('alert', 14)}<span>${rich(warn)}</span></span>` : '') +
        `</span><span class="kit-badge is-mute kit-editor-count"></span></div>` +
        `<textarea class="kit-editor-text" rows="3" autocomplete="off" aria-label="${esc(title)}" placeholder="${esc(l.placeholder || '/data/adb/example')}"></textarea>` +
        `<div class="kit-editor-foot"><span class="kit-editor-state"></span>` +
        `<button type="button" class="kit-btn kit-btn--outline" data-kit-revert>${esc(t('list.revert'))}</button>` +
        `<button type="button" class="kit-btn kit-btn--filled" data-kit-save>${esc(t('list.save'))}</button></div>` +
        `<span class="kit-row-desc kit-mono kit-ellipsis" dir="ltr" title="${esc(l.file)}">${esc(l.file)}</span>` +
        '</div></section>'
    }).join('') + '</div>'

  LISTS.forEach((l, i) => {
    const card = body.querySelector(`[data-editor="${i}"]`)
    const editor = kitEditor(card, {
      value: contents[i],
      labels: { count: (n) => countText(l, n), clean: t('list.clean'), dirty: t('list.dirty') },
      onSave: async (value) => {
        const lines = value.replace(/\r/g, '').split('\n')
        const ok = (s) => listLineOk(l.kind, cleanLine(s))
        const bad = lines.findIndex((s) => cleanLine(s) && !cleanLine(s).startsWith('#') && !ok(s))
        if (bad >= 0) { toast(t(BAD_KEY[l.kind] || 'list.bad').replace('%s', bad + 1)); return false }
        const entries = lines.map(cleanLine).filter((s) => s && !s.startsWith('#'))
        // A list whose entries get deleted: ask before saving a new entry
        if (l.destructive) {
          const before = new Set(contents[i].split('\n').map(cleanLine))
          if (entries.some((s) => !before.has(s)) && !(await confirmBox(t('list.confirmdel'), t('list.confirmdeld'), { danger: true }))) return false
        }
        const text = lines.map(cleanLine).join('\n').replace(/\n+$/, '') + '\n'
        const r = await exec(`echo '${b64(text)}' | base64 -d > ${DATA}/${l.file}`)
        if (r.errno !== 0) return false
        contents[i] = text
        await markPending(`list:${l.file}`)
        // The uid filter can be set without a reboot. Entries passed PKG_RE, so the joined
        // list holds only letters, digits, _ . and commas.
        let applied = false
        if (l.live === 'uidfilter' && entries.length) {
          applied = (await exec(`susfs set_sus_path_uid_filter '${entries.join(',')}'`)).errno === 0
        }
        toast(t(applied ? 'list.applied' : 'list.saved'))
        // Show the cleaned text as the saved state.
        setTimeout(() => { editor.value = text }, 0)
        return true
      }
    })
  })
}

async function renderLogsPage() {
  const body = $('page_body')
  setPageHead(t('page.logs'), t('page.logsd'))
  const [actions, stages] = await Promise.all([out(`cat ${DATA}/logs.txt 2>/dev/null`), out(`cat ${DATA}/log.txt 2>/dev/null`)])
  const block = (id, title, text, file) =>
    `<section class="kit-sec"><h2 class="kit-sec-title">${esc(title)}</h2><div class="kit-card kit-rim">` +
    `<pre class="kit-pre ns_log" id="${id}" dir="ltr" translate="no">${esc(text || t('logs.empty'))}</pre>` +
    `<div class="ns_log_foot"><span class="kit-mono kit-ellipsis" dir="ltr" title="${file}">${file}</span>` +
    `<button type="button" class="kit-btn kit-btn--outline" data-copy="${id}">${kitIcon('copy', 16)}<span>${esc(t('logs.copy'))}</span></button>` +
    `<button type="button" class="kit-btn kit-btn--outline" data-clear="${file}">${kitIcon('bin', 16)}<span>${esc(t('logs.clear'))}</span></button></div></div></section>`
  body.innerHTML =
    (isOn('config_brene_logs') ? '' : `<p class="ns_note is-top ns_warn">${rich(t('logs.off'))}</p>`) +
    `<div class="kit-grid">${block('log_actions', t('logs.actions'), actions, 'logs.txt')}${block('log_stages', t('logs.stages'), stages, 'log.txt')}</div>`
  body.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => copyText($(b.getAttribute('data-copy')).textContent)))
  body.querySelectorAll('[data-clear]').forEach((b) => b.addEventListener('click', async () => {
    await exec(`true > ${DATA}/${b.getAttribute('data-clear')}`); toast(t('logs.cleared')); renderLogsPage()
  }))
}

async function renderBackupPage() {
  const body = $('page_body')
  const secs = Number(await out(`[ -f ${BACKUP}/config.sh ] && date -r ${BACKUP}/config.sh +%s`))
  const when = secs ? new Intl.DateTimeFormat(lang === 'ar' ? 'ar-u-nu-latn' : undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(secs * 1000) : ''
  setPageHead(t('page.backup'), when ? t('backup.last').replace('%s', when) : t('backup.none'))
  body.innerHTML = '<div class="kit-list kit-rim">' +
    row({ icon: 'download', title: t('backup.export'), desc: t('backup.exportd'), id: 'act_export', end: kitIcon('chevron-right', 18, 'kit-chev') }) +
    row({ icon: 'rotate-ccw', title: t('backup.import'), desc: t('backup.importd'), id: 'act_import', attrs: when ? '' : 'disabled', end: kitIcon('chevron-right', 18, 'kit-chev') }) +
    row({ icon: 'bin', iconTone: 'err', title: t('backup.reset'), desc: t('backup.resetd'), id: 'act_reset', end: kitIcon('chevron-right', 18, 'kit-chev') }) +
    '</div>' + `<p class="ns_note ns_warn">${rich(t('backup.warn'))}</p>`
  const files = `config.sh ${LISTS.map((l) => l.file).join(' ')}`
  $('act_export').addEventListener('click', async () => {
    const r = await exec(`mkdir -p ${BACKUP} && cd ${DATA} && cp ${files} ${BACKUP}/ 2>/dev/null; [ -f ${BACKUP}/config.sh ]`)
    toast(r.errno === 0 ? t('backup.done') : t('backup.failed')); renderBackupPage()
  })
  $('act_import').addEventListener('click', async () => {
    if (!when || !(await confirmBox(t('backup.confirmimport'), t('backup.confirmimportd')))) return
    // The backup sits in shared storage, which any app with storage access can write, and
    // config.sh is sourced as root at boot, so nothing is copied as is. Only keys this
    // config already has are taken, with the same values the WebUI itself writes, and list
    // lines must pass the editor's checks. A redirect target must live under /data/adb:
    // its owner, mode and SELinux label are changed to match the file it stands in for.
    const saved = await out(`cat ${BACKUP}/config.sh 2>/dev/null`)
    // All accepted keys are written with one sed call instead of one shell per key. The
    // values passed the checks below, so they hold no quotes, |, $, ` or backslash.
    const edits = []
    for (const line of saved.split('\n')) {
      const m = line.trim().match(/^(config_[a-z0-9_]+)=(.*)$/)
      if (!m || !(m[1] in cfg)) continue
      const quoted = m[2].match(/^'([A-Za-z0-9._+:#\- ]{0,96})'$/)
      if (/^[01]$/.test(m[2])) edits.push(`-e "s|^${m[1]}=.*|${m[1]}=${m[2]}|"`)
      else if (quoted) edits.push(`-e "s|^${m[1]}=.*|${m[1]}='${quoted[1]}'|"`)
    }
    if (edits.length) await exec(`sed -i ${edits.join(' ')} ${CONFIG}`)
    for (const l of LISTS) {
      // A missing backup leaves the live list alone. An empty or whitespace file is a
      // real backup of an empty list, so it is written back (one trailing newline).
      if ((await exec(`test -f ${BACKUP}/${l.file}`)).errno !== 0) continue
      const read = await exec(`cat ${BACKUP}/${l.file}`)
      if (read.errno !== 0) continue
      const text = (read.stdout || '').trim()
      if (!text) {
        await exec(`echo '${b64('\n')}' | base64 -d > ${DATA}/${l.file}`)
        continue
      }
      const lines = text.replace(/\r/g, '').split('\n').map(cleanLine).filter((s) => !s || s.startsWith('#') ||
        (listLineOk(l.kind, s) && (l.kind !== 'redirect' || s.split(/\s+/)[1].startsWith('/data/adb/'))))
      // Entries of the delete list remove app folders: a backup must not add one unasked
      if (l.destructive) {
        const now = new Set((await out(`cat ${DATA}/${l.file} 2>/dev/null`)).split('\n').map(cleanLine))
        if (lines.some((s) => s && !s.startsWith('#') && !now.has(s)) &&
          !(await confirmBox(t('list.confirmdel'), t('list.confirmdeld'), { danger: true }))) continue
      }
      await exec(`echo '${b64(lines.join('\n').replace(/\n+$/, '') + '\n')}' | base64 -d > ${DATA}/${l.file}`)
    }
    await loadConfig(); await markPending('act:import', { replace: true }); toast(t('backup.restored'))
  })
  $('act_reset').addEventListener('click', async () => {
    if (!(await confirmBox(t('backup.confirmreset'), t('backup.confirmresetd'), { danger: true }))) return
    // The default config has an empty date; fill it now so the next boot never spoofs a
    // broken security patch level from it. Done inline (as update_config_date does), since
    // the WebUI shell cannot source the bash-only utils.sh. The same confirm also clears
    // every list: one trailing newline, same write as an empty restore.
    const wipe = LISTS.map((l) => `echo '${b64('\n')}' | base64 -d > ${DATA}/${l.file}`).join(' && ')
    const r = await exec(`cp ${MODULE}/config.sh ${CONFIG} && sed -i -e "s/^CURRENT_YEAR=.*/CURRENT_YEAR='$(date +%Y)'/" -e "s/^CURRENT_MONTH=.*/CURRENT_MONTH='$(date +%m)'/" -e "s/^CURRENT_DAY=.*/CURRENT_DAY='$(date +%d)'/" ${CONFIG} && ${wipe}`)
    if (r.errno === 0) { await loadConfig(); await markPending('act:reset', { replace: true }); toast(t('backup.resetdone')) }
  })
}

/* ---------- trace check ----------
   Honest probing: property traces are read live (resetprop changes them for everyone,
   root included) and score as clean or exposed. The sepolicy, init .rc and debug_ramdisk
   rows are the switch, not a live read: "set" when the option is on, "exposed" when it
   is off. "set" is not a verified clean and does not count as covered. The framework jar
   and the SELinux su domain stay "cant". */
const ROM_RE = Object.keys(ROM_NAMES).join('|') + '|lineage|crdroid|evolution|test-keys|userdebug'

async function scanChecks() {
  // The three reads are independent, so they go out at once
  const [fp, romNamed, dbgExists] = await Promise.all([
    out('getprop ro.build.fingerprint'),
    out(`resetprop 2>/dev/null | grep -iE '${ROM_RE}' | grep -ivE 'fingerprint|description|flavor|display|incremental' | head -1`),
    exists('/debug_ramdisk'),
  ])

  const checks = []
  // 1) build fingerprint (live)
  const fpDirty = /test-keys|userdebug|eng\.|lineage|crdroid|evolution/i.test(fp)
  checks.push({ t: t2('بصمة البناء', 'Build fingerprint'), d: 'ro.build.fingerprint',
    state: fp ? (fpDirty ? 'exposed' : 'clean') : 'clean', fix: '#hiding/rom', live: true })
  // 2) ROM-named properties still present (live)
  checks.push({ t: t2('خصائص باسم الروم', 'ROM-named properties'), d: 'resetprop',
    state: romNamed ? 'exposed' : 'clean', fix: '#hiding/rom', live: true,
    detail: romNamed || '' })
  // 3) sepolicy / policy files (the switch, not a live read)
  checks.push({ t: t2('نصوص الروم في السياسة', 'ROM strings in policy'), d: 'sepolicy.cil / file_contexts',
    state: isOn('config_hide_lineage_strings') ? 'set' : 'exposed', fix: '#hiding/rom' })
  // 4) init .rc root lines (the switch, not a live read)
  checks.push({ t: t2('أسطر الروت في init', 'Root lines in init'), d: 'init .rc',
    state: isOn('config_hide_root_rc_lines') ? 'set' : 'exposed', fix: '#hiding/rom' })
  // 5) /debug_ramdisk timestamp (the switch, not a live read; every ROM, only if the path exists)
  if (dbgExists) checks.push({ t: t2('وقت /debug_ramdisk', '/debug_ramdisk time'), d: '/debug_ramdisk',
    state: isOn('config_old_debug_ramdisk_time') ? 'set' : 'exposed', fix: '#hiding/paths' })
  // 6) framework jar (cannot hide safely)
  checks.push({ t: t2('ملف framework', 'Framework jar'), d: 'org.*.platform.jar',
    state: 'cant', note: t2('إخفاؤه يكسر التطبيقات', 'Hiding it breaks apps') })
  // 7) SELinux su domain (kernel-level)
  checks.push({ t: t2('سياسة SELinux', 'SELinux policy'), d: 'su domain',
    state: 'cant', note: t2('على مستوى النواة', 'Kernel level') })
  return checks
}

async function renderScanPage() {
  const body = $('page_body')
  setPageHead(t('page.scan'), t('page.scand'))
  body.innerHTML = `<p class="ns_note is-top">${rich(t('scan.note'))}</p><div class="kit-card kit-rim ns_scan"><div class="kit-loader"></div></div>`
  const checks = await scanChecks()
  if (currentRoute !== 'hiding/scan') return
  // "set" is the switch, not a live read, so it is not covered and not in the score.
  const coverable = checks.filter((c) => c.state !== 'cant' && c.state !== 'set')
  const good = coverable.filter((c) => c.state === 'hidden' || c.state === 'clean').length
  const badge = (c) => {
    if (c.state === 'set') return { badge: t('scan.set'), badgeTone: 'mute' }
    if (c.state === 'hidden' || c.state === 'clean') return { badge: t(c.state === 'clean' ? 'scan.clean' : 'scan.hidden'), badgeTone: 'ok' }
    if (c.state === 'cant') return { badge: t('scan.cant'), badgeTone: 'mute' }
    return { badge: t('scan.exposed'), badgeTone: 'warn' }
  }
  body.innerHTML = `<p class="ns_note is-top">${rich(t('scan.note'))}</p>` +
    `<div class="kit-card kit-rim ns_scan"><span class="ns_scan_n" dir="ltr">${good}/${coverable.length}</span>` +
    `<span class="ns_scan_l">${esc(t('scan.coveredn').replace('%a', '').replace('/%b', '').trim())}</span>` +
    `<button type="button" class="kit-btn kit-btn--outline" id="scan_run">${kitIcon('refresh-ccw', 16)}<span>${esc(t('scan.run'))}</span></button></div>` +
    '<div class="kit-list kit-rim">' + checks.map((c) => {
      const tone = c.state === 'exposed' ? 'warn' : (c.state === 'cant' || c.state === 'set') ? 'mute' : ''
      const icon = c.state === 'exposed' ? 'alert' : c.state === 'cant' ? 'cpu' : c.state === 'set' ? 'shield' : 'circle-check'
      const descHTML = `<span class="kit-mono kit-ellipsis" dir="ltr" title="${esc(c.detail || c.d)}">${esc(c.detail || c.d)}</span>` +
        (c.note ? `<span class="ns_warn" style="display: block;">${esc(c.note)}</span>` : '') +
        (c.state === 'exposed' && c.fix ? `<button type="button" class="kit-btn kit-btn--tonal ns_fix" data-href="${c.fix}">${esc(t('scan.fix'))}</button>` : '')
      return row({ icon, iconTone: tone, title: c.t, descHTML, ...badge(c) })
    }).join('') + '</div>'
  $('scan_run').addEventListener('click', renderScanPage)
}

/* ---------- tools ---------- */
const TOOL_SECTIONS = [
  { id: 'tools-stack', title: 'tools.stack', rows: [
    { module: 'treat_wheel', name: 'NextWheel', url: 'https://github.com/ifoknr/NextWheel', desc: 'tools.nextwheel' },
    { module: 'rezygisk', name: 'NextZygisk', url: 'https://github.com/ifoknr/NexTZygisk', desc: 'tools.nextzygisk' },
  ] },
  { id: 'tools-hiding', title: 'tools.hiding', rows: [
    { module: 'hma_oss_zygisk', name: 'HMA-OSS', url: 'https://github.com/frknkrc44/HMA-OSS', desc: 'tools.hma' },
  ] },
  { id: 'tools-integrity', title: 'tools.integrity', note: 'tools.alwaysstrongnote', rows: [
    { module: 'tricky_store', want: 'AlwaysStrong', name: 'AlwaysStrong', url: 'https://github.com/evoker0/AlwaysStrong', desc: 'tools.alwaysstrong' },
    { module: 'playintegrityfix', want: 'Play Integrity Fix', name: 'Play Integrity Fix', url: 'https://github.com/KOWX712/PlayIntegrityFix', desc: 'tools.pif' },
    { module: 'teesim', want: 'TEESimulator', name: 'TEESimulator', url: 'https://github.com/JingMatrix/TEESimulator', desc: 'tools.tee' },
    { module: 'TA_utl', want: 'Tricky Addon', name: 'Tricky Addon', url: 'https://github.com/KOWX712/Tricky-Addon-Update-Target-List', desc: 'tools.ta' },
  ] },
  { id: 'tools-detectors', title: 'tools.detectors', note: 'tools.detectorsnote', rows: [
    { app: 'gr.nikolasspyr.integritycheck', name: 'Integrity Check', url: 'https://github.com/nikolasspyr/integrity-check', desc: 'tools.integritycheck' },
    { app: 'com.reveny.nativecheck', name: 'Native Detector', url: 'https://github.com/reveny/Android-Native-Root-Detector', desc: 'tools.native' },
    { app: 'com.lingqing.trustattestor', name: 'TrustAttestor', url: 'https://github.com/LingQingBigKing/TrustAttestor', desc: 'tools.trust' },
    { app: 'com.juanma0511.rootdetector', name: 'KKND Detector', url: 'https://github.com/juanma0511/kknd_Root_Detector', desc: 'tools.kknd' },
    { app: 'io.github.vvb2060.keyattestation', name: 'Key Attestation', url: 'https://github.com/VisionR1/KeyAttestation/releases', desc: 'tools.keyatt' },
    { app: 'me.zhanghai.android.files', name: 'Material Files', url: 'https://github.com/zhanghai/MaterialFiles', desc: 'tools.materialfiles' },
    { app: 'ru.vd171.vdgoogle', name: 'VD Google', url: 'https://github.com/VD171/VD-Google/releases', desc: 'tools.vdgoogle' },
  ] },
  { id: 'tools-conflict', title: 'tools.conflict', conflict: true, rows: [
    { module: 'brene', name: 'BRENE', desc: 'tools.conflictsub' },
    { module: 'susfs4ksu', name: 'susfs4ksu-module', desc: 'tools.conflictsub' },
    { module: 'susfs_manager', name: 'SuSFS Manager', desc: 'tools.conflictsub' },
    { module: 'ReSuSFS', name: 'ReSuSFS', desc: 'tools.conflictsub' },
  ] },
  { id: 'tools-untested', title: 'tools.untested', conflict: true, note: 'tools.untestednote', rows: [
    { module: 'playintegrityfix', want: 'Integrity Box', name: 'Integrity Box', desc: 'tools.untestedsub' },
    { module: 'fgetpriority', name: 'fgetpriority', desc: 'tools.untestedsub' },
    { module: 'oh_my_keymint', name: 'Oh My Keymint', desc: 'tools.untestedsub' },
    { module: 'Yurikey', name: 'Yurikey Manager', desc: 'tools.untestedsub' },
    { module: 'zygisksu', name: 'Zygisk Next / NeoZygisk / NyaZygisk', desc: 'tools.untestedsub' },
    { module: 'zygisk_lsposed', name: 'LSPosed / ReLSPosed / LSPosed-Irena', desc: 'tools.untestedsub' },
    { module: 'onyxzygisk', name: 'OnyxZygisk', url: 'https://github.com/OnyxZygisk/OnyxZygisk', desc: 'tools.untestedsub' },
    { module: 'yukizygisk', name: 'YukiZygisk', desc: 'tools.untestedsub' },
    { module: 'zygisknextsu', name: 'ZNNext', desc: 'tools.untestedsub' },
    { module: 'zygisk-assistant', name: 'Zygisk Assistant', desc: 'tools.untestedsub' },
    { module: 'zygisk-detach', name: 'zygisk-detach', desc: 'tools.untestedsub' },
    { module: 'zygisk_nohello', name: 'Nohello', desc: 'tools.untestedsub' },
    { module: 'zygisk_shamiko', name: 'Shamiko', desc: 'tools.untestedsub' },
    { module: 'zygisk_fusehide', name: 'FuseHide', desc: 'tools.untestedsub' },
    { module: 'meta-nomount', name: 'NoMount Suite', desc: 'tools.untestedsub' },
    { module: 'hybrid_mount', name: 'Hybrid Mount', desc: 'tools.untestedsub' },
    { module: 'magic_mount_rs', name: 'Magic Mount-rs', desc: 'tools.untestedsub' },
    { module: 'mountify', name: 'mountify', desc: 'tools.untestedsub' },
    { module: 'meta-overlayfs', name: 'OverlayFS MetaModule', desc: 'tools.untestedsub' },
  ] },
  { id: 'tools-community', title: 'tools.community', note: 'tools.help', rows: [
    { name: 'ifoknr.com', url: 'https://ifoknr.com/app/', desc: 'tools.site', icon: 'globe' },
    { name: 'BeNeXTBrO', url: 'https://t.me/BeNeXTBrO', desc: 'tools.group', icon: 'users' },
    { name: 'IFOKNR', url: 'https://github.com/ifoknr', desc: 'tools.dev', icon: 'git-fork' },
  ] },
]

function renderToolsSkeleton() {
  $('tools_body').innerHTML = TOOL_SECTIONS.map((s) =>
    `<section class="kit-sec" id="${s.id}"><h2 class="kit-sec-title">${esc(t(s.title))}</h2><div class="kit-list kit-rim">` +
    s.rows.map((r, i) => {
      const titleHTML = r.url
        ? `<a class="kit-link" href="${r.url}" translate="no"><bdi>${esc(r.name)}</bdi>${kitIcon('arrow-up-right', 14)}</a>`
        : `<bdi translate="no">${esc(r.name)}</bdi>`
      const status = r.module || r.app ? `<span class="ns_status" data-status="${s.id}:${i}"><span class="kit-badge is-mute">…</span></span>` : ''
      return row({ icon: r.icon || (r.app ? 'search' : 'puzzle'), iconTone: 'mute', titleHTML, desc: t(r.desc), end: status })
    }).join('') + '</div>' +
    (s.note ? `<p class="ns_note">${rich(t(s.note))}</p>` : '') + '</section>').join('')
}

let toolsRendered = false
/* INFO: One shell checks every row (about 40), instead of 1 to 3 commands per row. Each row
           prints "<section>:<row> <state> <module name>": state is i (installed), d
           (disabled) or n (not installed). Ids and packages are constants from TOOL_SECTIONS. */
function toolsScript() {
  return TOOL_SECTIONS.flatMap((s) => s.rows.map((r, i) => {
    const id = `${s.id}:${i}`
    if (r.app) return `pm path ${r.app} >/dev/null 2>&1 && echo "${id} i" || echo "${id} n"`
    if (!r.module) return ''
    const d = `/data/adb/modules/${r.module}`
    return `if [ -e ${d} ]; then s=i; [ -e ${d}/disable ] && s=d; echo "${id} $s $(sed -n 's/^name=//p' ${d}/module.prop 2>/dev/null | head -n 1)"; else echo "${id} n"; fi`
  })).filter(Boolean).join('\n')
}
async function renderTools() {
  if (!toolsRendered) { renderToolsSkeleton(); toolsRendered = true }
  const states = {}
  for (const line of (await out(toolsScript())).split('\n')) {
    const [id, state = 'n', ...name] = line.trim().split(' ')
    if (id) states[id] = { state, name: name.join(' ').trim() }
  }
  TOOL_SECTIONS.forEach((s) => s.rows.forEach((r, i) => {
    const cell = document.querySelector(`[data-status="${s.id}:${i}"]`)
    if (!cell) return
    const { state, name } = states[`${s.id}:${i}`] || { state: 'n', name: '' }
    const installed = state !== 'n'
    if (r.app) {
      cell.innerHTML = installed
        ? `<button type="button" class="kit-btn kit-btn--tonal" data-open="${r.app}">${esc(t('tools.open'))}</button>`
        : `<span class="kit-badge is-mute">${esc(t('tools.notinstalled'))}</span>`
      return
    }
    // some modules share an id (AlwaysStrong uses tricky_store), so check the name too
    let text, tone
    if (!installed) { text = t('tools.notinstalled'); tone = 'mute' }
    else if (r.want && !name.toLowerCase().includes(r.want.toLowerCase())) { text = t('tools.other'); tone = 'err' }
    else if (state === 'd') { text = t('tools.disabled'); tone = 'mute' }
    else { text = t('tools.installed'); tone = s.conflict ? 'err' : 'ok' }
    cell.innerHTML = `<span class="kit-badge ${TONE[tone]}">${esc(text)}</span>`
  }))
}

/* ---------- settings ---------- */
function renderMode() {
  const current = kitGetMode()
  document.querySelectorAll('#mode_seg [data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === current)))
}
let settingsBound = false
async function renderSettings() {
  renderMode()
  document.querySelectorAll('#lang_seg [data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === langPref)))
  if (!settingsBound) {
    settingsBound = true
    $('mode_seg').addEventListener('click', (e) => {
      const mode = e.target.closest('[data-mode]')?.getAttribute('data-mode')
      if (!mode) return
      kitHaptic(); kitSetMode(mode); renderMode()
    })
    window.addEventListener('kit:theme', renderMode)
    $('lang_seg').addEventListener('click', (e) => {
      const value = e.target.closest('[data-lang]')?.getAttribute('data-lang')
      if (!value || value === langPref) return
      try { localStorage.setItem(LANG_KEY, value) } catch (err) {}
      location.reload()
    })
    kitThemePicker($('theme_picker'), { colors: t('colors.colors'), mine: t('colors.mine'), soft: t('colors.soft') })
  }
  const g = $('settings_general')
  g.innerHTML = switchRow('config_brene_logs', t('settings.logs'), t('settings.logsd'), '', false, 'terminal') +
    row({ icon: 'power', iconTone: 'err', title: t('settings.reboot'), desc: t('settings.rebootd'), id: 'reboot_row', end: kitIcon('chevron-right', 18, 'kit-chev') })
  bindSwitches(g)
  $('reboot_row').addEventListener('click', reboot)
  $('about-version').textContent = moduleVersion || '—'
}

/* ---------- open an installed detection app ---------- */
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-open]')
  if (!b) return
  const pkg = b.getAttribute('data-open')
  if (!/^[a-z0-9_.]+$/i.test(pkg)) return
  kitHaptic()
  // force-stop first so a stale instance of the Play Integrity checker starts clean (BRENE e66af9e)
  const stop = pkg === 'gr.nikolasspyr.integritycheck' ? `cmd activity force-stop ${pkg}; ` : ''
  exec(`${stop}cmd activity start -n "$(cmd package resolve-activity --brief ${pkg} | tail -n 1)"`)
})

/* ---------- links ---------- */
// The WebUI is a WebView: following a link would replace the app with the page. Hand
// developer links to the system browser instead.
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="https://"]')
  if (!a) return
  e.preventDefault()
  const url = a.href.replace(/'/g, '')
  if (typeof ksu === 'undefined') { window.open(url, '_blank'); return }
  exec(`cmd activity start -a android.intent.action.VIEW -d '${url}'`)
})

// Rows and buttons that lead to another route
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-href]')
  if (!el || el.disabled) return
  kitHaptic()
  location.hash = el.getAttribute('data-href').replace(/^#/, '')
})

/* ---------- router ---------- */
// #home, #hiding, #tools, #settings, or #hiding/<page>. Hash routing gives the WebView a
// history, so the system back gesture returns from a page to the hub.
const TABS = ['home', 'hiding', 'tools', 'settings']
const SPECIAL = {
  features: { render: renderFeaturesPage },
  lists: { render: renderListsPage },
  logs: { render: renderLogsPage },
  backup: { render: renderBackupPage },
  scan: { render: renderScanPage },
}

const nav = $('navbar')
const navButtons = () => [...nav.querySelectorAll('.kit-nav-btn[data-tab]')]
function navSelect(tab, animate = true) {
  navButtons().forEach((b) => {
    if (b.getAttribute('data-tab') === tab) b.setAttribute('aria-current', 'page')
    else b.removeAttribute('aria-current')
  })
  kitNavSync(nav, animate)
}

/* INFO: Tabs: a tap opens a tab; dragging across the bar moves the pill with the finger and
           lifting it opens the tab under it. */
function initNavbar() {
  let startX = 0, active = false, dragged = false
  const nearest = (x) => {
    let best = null, dist = Infinity
    for (const b of navButtons()) {
      const r = b.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - x)
      if (d < dist) { dist = d; best = b }
    }
    return best
  }
  navButtons().forEach((b) => b.addEventListener('click', () => {
    if (dragged) return
    kitHaptic()
    location.hash = b.getAttribute('data-tab')
  }))
  const items = nav.querySelector('.kit-nav-items')
  items.addEventListener('pointerdown', (e) => { startX = e.clientX; active = true; dragged = false })
  items.addEventListener('pointermove', (e) => {
    if (!active) return
    if (!dragged && Math.abs(e.clientX - startX) < 8) return
    if (!dragged) { dragged = true; try { items.setPointerCapture(e.pointerId) } catch (err) {} }
    const near = nearest(e.clientX)
    if (near && near.getAttribute('aria-current') !== 'page') navSelect(near.getAttribute('data-tab'))
  })
  const end = (e) => {
    if (!active) return
    active = false
    if (!dragged) return
    const tab = nearest(e.clientX)?.getAttribute('data-tab')
    if (tab && tab !== currentTab) { kitHaptic(); location.hash = tab } else navSelect(currentTab)
    setTimeout(() => { dragged = false }, 0)
  }
  items.addEventListener('pointerup', end)
  items.addEventListener('pointercancel', end)
  window.addEventListener('resize', () => kitNavSync(nav, false))
}

let currentPanel = null
let currentTab = 'home'
let currentRoute = ''
let routing = Promise.resolve()

function panelEl(name) { return document.querySelector(`.ns_panel[data-panel="${name}"]`) }

async function showPanel(name, tab) {
  const target = panelEl(name)
  target.querySelector('.kit-main').scrollTop = 0
  if (!currentPanel) {
    target.classList.add('is-active')
    target.style.display = ''
    currentPanel = name
    return
  }
  if (currentPanel === name) return
  const from = panelEl(currentPanel)
  const fromName = currentPanel
  currentPanel = name
  target.classList.add('is-active')
  target.style.display = 'none'
  if (name === 'page' && fromName === 'hiding') await kitPushPage(from, target)
  else if (fromName === 'page' && name === 'hiding') await kitPopPage(from, target)
  else {
    const fromIndex = fromName === 'page' ? TABS.indexOf('hiding') + 0.5 : TABS.indexOf(fromName)
    await kitPageSwap(from, target, TABS.indexOf(tab) >= fromIndex ? 1 : -1)
  }
  from.classList.remove('is-active')
  from.style.display = ''
  target.style.display = ''
}

async function route() {
  const hash = location.hash.replace(/^#/, '')
  const [tab0, sub] = hash.split('/')
  const tab = TABS.includes(tab0) ? tab0 : 'home'
  const special = sub && SPECIAL[sub]
  const page = sub && visiblePages().find((p) => p.id === sub)
  const inPage = tab === 'hiding' && (special || page)
  currentRoute = inPage ? `hiding/${sub}` : tab
  currentTab = tab

  navSelect(tab)

  // Render first, so the page comes in already filled.
  if (inPage) {
    $('page_body').innerHTML = ''
    if (special) { const p = special.render(); await Promise.race([p, new Promise((r) => setTimeout(r, 250))]) } else renderConfigPage(page)
  } else if (tab === 'home') await renderHome()
  else if (tab === 'hiding') renderHub()
  else if (tab === 'tools') renderTools()
  else if (tab === 'settings') await renderSettings()

  await showPanel(inPage ? 'page' : tab, tab)
}

function currentTabFromHash() {
  const [tab0, sub] = location.hash.replace(/^#/, '').split('/')
  return TABS.includes(tab0) && !sub ? tab0 : (TABS.includes(tab0) ? 'sub' : 'home')
}

function queueRoute() {
  routing = routing.then(route).catch((err) => console.error('route failed', err))
  return routing
}

let lastRefresh = 0
function renderUpdated() {
  if (!lastRefresh) return
  const time = new Date(lastRefresh).toLocaleTimeString(lang === 'ar' ? 'ar-u-nu-latn' : [], { hour: '2-digit', minute: '2-digit' })
  $('updated').innerHTML = `${moduleVersion ? `<bdi dir="ltr" translate="no">${esc(moduleVersion)}</bdi> · ` : ''}${esc(t('ui.updated').replace('%s', time))}`
}

async function refresh() {
  document.querySelectorAll('[data-refresh]').forEach((b) => b.classList.add('kit-spin'))
  try {
    if (currentTabFromHash() === 'home' && !homeData) homeData = readHomeData()
    await Promise.all([loadConfig(), loadKernel(), loadVersion()])
    await queueRoute()
    homeData = null
    lastRefresh = Date.now()
    renderUpdated()
  } finally {
    setTimeout(() => document.querySelectorAll('[data-refresh]').forEach((b) => b.classList.remove('kit-spin')), 300)
  }
}

/* INFO: The back button goes back in history, or to the hub when the page was opened
           directly. */
$('back').addEventListener('click', () => {
  kitHaptic()
  if (history.length > 1) history.back(); else location.hash = 'hiding'
})
document.querySelectorAll('[data-refresh]').forEach((b) => b.addEventListener('click', () => { kitHaptic(); refresh() }))
$('device_copy').addEventListener('click', () => copyText('NextSUSFS\n' + deviceRows.map(([k, v]) => `${k}: ${v}`).join('\n'), t('home.copied')))

applyI18n()
initNavbar()
navSelect('home', false)
restorePending()
window.addEventListener('hashchange', queueRoute)
refresh().finally(() => { $('loading').style.display = 'none' })
