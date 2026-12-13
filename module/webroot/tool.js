/* INFO: Everything NextSUSFS specific the shared design kit (kit/) needs. The kit files
           themselves are identical in NextZygisk, NextWheel and NextSUSFS. */
export default {
  id: 'nextsusfs',
  name: 'NextSUSFS',
  /* INFO: Hero and brand sticker, a file in kit/stickers/ (Ghosty with sunglasses). */
  sticker: 's4-08',
  stickerAlt: { ar: 'غوستي، شبح NextSUSFS', en: 'Ghosty, mascot of NextSUSFS' },
  /* INFO: The mode key is the one the old theme selector used (system, dark, light), so a
             saved choice survives the update. */
  storage: { mode: '/NextSUSFS/theme', theme: '/NextSUSFS/palette' },
  defaultTheme: 'forest',
  defaultMode: 'system'
}
