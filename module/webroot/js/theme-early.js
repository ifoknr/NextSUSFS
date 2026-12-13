/* INFO: A plain (non-module) script that runs while the head is parsed, before the first
           paint. It sets the saved theme, mode, language and direction on <html>, so the
           page never shows the default light theme first and then fades to the saved one.
           kitInit() in preloader.js applies the same values again a moment later. */
;(function () {
  var html = document.documentElement
  var read = function (key) { try { return localStorage.getItem(key) } catch (e) { return null } }

  var mode = read('/NextSUSFS/theme')
  if ([ 'light', 'dark', 'amoled', 'system' ].indexOf(mode) < 0) mode = 'system'
  var dark = mode === 'system'
    ? !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)
    : mode !== 'light'
  var theme = read('/NextSUSFS/palette')
  if (theme && /^[a-z-]+$/.test(theme)) html.setAttribute('data-kit-theme', theme)
  html.setAttribute('data-kit-mode', dark ? 'dark' : 'light')
  if (mode === 'amoled') html.setAttribute('data-kit-amoled', '')

  var pref = read('/NextSUSFS/language') || 'system'
  var lang = pref === 'system' ? (navigator.language || 'en').slice(0, 2) : pref
  if (lang !== 'ar') lang = 'en'
  html.setAttribute('lang', lang)
  html.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr')
})()
