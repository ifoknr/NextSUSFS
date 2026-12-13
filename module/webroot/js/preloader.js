/* INFO: Runs in the head: language, direction and the kit theme are applied before the
           app renders, so there is no flash of the wrong theme or direction. */
import { kitInit } from '../kit/kit.js'
import tool from '../tool.js'

const LANG_KEY = '/NextSUSFS/language'
let pref = 'system'
try { pref = localStorage.getItem(LANG_KEY) || 'system' } catch {}
let lang = pref === 'system' ? (navigator.language || 'en').slice(0, 2) : pref
if (lang !== 'ar') lang = 'en'

const html = document.documentElement
html.setAttribute('lang', lang)
html.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr')

kitInit(tool)
