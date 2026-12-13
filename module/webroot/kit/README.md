# Shared design kit (design 8)

This folder is copied **byte for byte** into every tool's `webroot/kit/`. Never edit it in only one
tool. After a change, run `sh .github/scripts/kit-check.sh webroot/kit --update`, then copy the
folder (with the new `MANIFEST.sha256`) into the other tools. CI runs `kit-check.sh webroot/kit`.

Nothing in here may name a tool. Everything tool specific (sticker, storage keys, strings) is passed
in from the tool's own files. The kit has no strings of its own: every label is a parameter.

## Setup

```html
<html class="kit" lang="en" dir="ltr">
<link rel="stylesheet" href="kit/fonts.css">
<link rel="stylesheet" href="kit/themes.css">
<link rel="stylesheet" href="kit/kit.css">
<body class="kit-app"> ... </body>
```

```js
import { kitInit } from './kit/kit.js'
kitInit({
  sticker: 's1-05',                      // file name in kit/stickers (hero, brand, rail)
  stickerAlt: { ar: '...', en: '...' },
  storage: { mode: 'tool/mode', theme: 'tool/theme' },  // localStorage keys
  defaultTheme: 'forest',
  defaultMode: 'system'                  // light | dark | amoled | system
})
```

Stickers are WebP built from the approved PNG originals by `.github/scripts/kit-gen-stickers.py`
(400 px for hero and brand, 192 px in `stickers/bg/` for the pattern). The pattern fades in
after the page has loaded and the grain is one cached noise tile, so neither delays the first screen.

`kitInit` applies the theme, mounts the background pattern and grain, and hydrates these
attributes (also on nodes added later):

| Attribute | Effect |
|---|---|
| `<img data-kit-sticker>` | the tool sticker |
| `data-kit-icon="name"` (+ `data-kit-size="22"`) | Keyline icon from `icons.js` |
| `data-kit-eyes="look\|left\|right\|up\|closed\|happy"` | Ghosty eyes peeking over a button |
| `data-kit-mode-toggle` | light/dark toggle button |

Set `dir="rtl"` on `<html>` for Arabic. Everything in the kit mirrors itself.

**RTL rule:** wrap text that comes from modules, apps or the user (names, authors, descriptions,
paths) in `<bdi>…</bdi>`. Do not put `dir="auto"` on block elements: it also flips their alignment.

## Existing building blocks (short)

- **Page:** `.kit-page` > `header.kit-header` (`.kit-brand`, `.kit-htext` > `.kit-htitle` + `.kit-hsub`, `.kit-hactions`) + `main.kit-main` > `.kit-grid` > `section.kit-sec` (`.kit-sec-title`).
- **Surfaces:** `.kit-list.kit-rim` (rows), `.kit-card.kit-rim` (padding, gap 14), `.kit-kv` > `.kit-kv-row` > `.kit-kv-k` + `.kit-kv-v` (add `dir="ltr"` for Latin values).
- **Row:** `.kit-row` > `.kit-ibox` (`.is-err`/`.is-warn`/`.is-mute`) + `.kit-row-body` > `.kit-row-title` + `.kit-row-desc`, then `.kit-badge` (same tones) and `.kit-chev` (chevron-right, mirrors in RTL). Use `<button class="kit-row">` or `<label class="kit-row">` when it is interactive.
- **Switch:** `<span class="kit-switch"><input type="checkbox"><span class="kit-switch-track"><span class="kit-switch-thumb"></span></span></span>`.
- **Buttons:** `.kit-btn` + `--filled` / `--tonal` / `--outline` / `--danger` / `--block`.
- **Segmented:** `.kit-seg` > `button[aria-pressed]`. **Settings card:** `.kit-card.kit-setcard` > `.kit-setrow` (`.kit-setrow-label` + control).
- **Themes:** `kitThemePicker(container, { colors, mine, soft })`. Use `kitSetMode(mode)`, `kitSetTheme(id)`, `kitGetMode()`, `kitGetTheme()`. A `kit:theme` event fires on `window` on every change.
- **Feedback:** `kitToast(message)`. `await kitDialog({ title, message, icon, tone: 'danger', mono, wide, actions: [{ label, value, kind, eyes }] })`. `await kitConfirm({ title, message, confirm, cancel, danger })` resolves true or false.
- **Sheet:** `kitSheetEnter(el, onDismiss)` / `kitSheetLeave(el)`. `el` holds `.kit-sheet-head` > `.kit-sheet-handle` + `.kit-sheet-bar` (`.kit-sheet-title`, close `.kit-iconbtn`).
- **Motion:** `kitPageSwap(outEl, inEl, dir)` switches tabs (dir 1 forward, -1 back). `kitEnter(el)` staggers rows in. `kitHaptic()`.

## Long values: one line, ellipsis, full text in the title

The owner's rule: key/value rows are single aligned lines. Long single strings never wrap.

- `.kit-kv-row` stays on one line. The label (`.kit-kv-k`) keeps its natural width up to 60%, and the value (`.kit-kv-v`) gets the rest. Both are cut with an ellipsis.
- For file names, paths and ids in rows or subtitles, use `<span class="kit-ellipsis">`. A `.kit-row-desc.kit-mono` gets the same treatment automatically.
- **Titles:** `kitFullTitle(scope = document)` copies the full text into `title` on `.kit-kv-k`, `.kit-kv-v`, `.kit-ellipsis` and `.kit-row-desc.kit-mono`.
  - `kitHydrate` runs it for you, also on content added or changed later, so you normally never call it.
  - A `title` you write yourself is kept. Titles the kit set itself (marked `data-kit-title`) follow the text when it changes.
- Keep a Copy action next to values people need in full (for example a kernel version).

```html
<div class="kit-kv-row"><span class="kit-kv-k">Kernel</span><span class="kit-kv-v" dir="ltr"><bdi>6.1.118-android14-11-…</bdi></span></div>
<span class="kit-row-desc kit-mono" dir="ltr">hide_non_standard_sdcard_paths_exceptions.txt</span>
```

## Navigation (3 or 4 tabs)

```html
<div class="kit-nav-fade" aria-hidden="true"></div>
<nav class="kit-nav kit-float">
  <div class="kit-nav-brand"><img data-kit-sticker alt=""></div>   <!-- shown on tablet rail -->
  <div class="kit-nav-items">
    <span class="kit-nav-ind" aria-hidden="true"></span>
    <button class="kit-nav-btn" aria-current="page"><span data-kit-icon="home" data-kit-size="22"></span><span class="kit-nav-label">Home</span></button>
    <!-- 2 or 3 more buttons -->
  </div>
</nav>
```

The tabs share the capsule width equally, so 3 and 4 tabs both work. After changing
`aria-current`, call `kitNavSync(nav)` to slide the pill. On phones it is a floating capsule; at 720px
and wider it becomes a rail.

## New components

### Sub-page header with back button

```html
<div class="kit-page">
  <header class="kit-header kit-subhead">
    <button type="button" class="kit-iconbtn kit-back" data-kit-icon="chevron-right" aria-label="Back"></button>
    <div class="kit-htext"><h1 class="kit-htitle">Title</h1><div class="kit-hsub">optional</div></div>
    <div class="kit-hactions"><!-- optional --></div>
  </header>
  <main class="kit-main">…</main>
</div>
```

- The chevron points to the start side: left in LTR, right in RTL. The CSS does this, so always use `chevron-right`.
- To open it, call `kitPushPage(parentPageEl, subPageEl)`. It enters from the end side.
- To go back, call `kitPopPage(subPageEl, parentPageEl)`. This reverses the motion.
- Both functions are mirrored in RTL and fade only under reduced motion. Both elements are page wrappers (their `display` is switched).

### Text field row

```html
<div class="kit-list kit-rim">
  <label class="kit-field">                         <!-- add .is-disabled, or disable the input -->
    <span class="kit-field-label">Package name</span>
    <span class="kit-field-box">
      <input class="kit-input kit-mono" dir="ltr" placeholder="…">   <!-- kit-mono optional -->
      <!-- optional trailing icon or .kit-iconbtn -->
    </span>
    <span class="kit-field-hint">Hint text</span>
  </label>
</div>
```

- `kitFieldError(fieldEl, 'Message')` shows an inline error: red ring, alert icon, `role="alert"`, and `aria-invalid` on the input. The hint is hidden while the error shows.
- `kitFieldError(fieldEl, '')` clears the error.
- A disabled field is dimmed (`<input disabled>` or `.kit-field.is-disabled`).
- Several fields in one `.kit-list` get dividers between them.

### List editor card

```html
<div class="kit-card kit-editor kit-rim">
  <div class="kit-editor-head">
    <span class="kit-ibox" data-kit-icon="folder"></span>
    <span class="kit-row-body"><span class="kit-row-title">Hidden paths</span><span class="kit-row-desc">One per line.</span></span>
    <span class="kit-badge is-mute kit-editor-count"></span>
  </div>
  <textarea class="kit-editor-text" placeholder="…"></textarea>
  <div class="kit-editor-foot">
    <span class="kit-editor-state"></span>
    <button type="button" class="kit-btn kit-btn--outline" data-kit-revert>Revert</button>
    <button type="button" class="kit-btn kit-btn--filled" data-kit-save>Save</button>
  </div>
</div>
```

```js
const ed = kitEditor(cardEl, {
  value: 'line1\nline2',
  labels: { count: (n) => `${n} lines`, clean: 'Saved', dirty: 'Unsaved changes' },
  onSave: async (text) => { await write(text); return true }   // return false or throw = stays dirty
})
ed.value          // current text
ed.value = '...'  // sets the text and makes it the saved state
ed.dirty          // boolean
```

- The editor sets `data-dirty="true|false"` on the card. While dirty, a warning dot shows and Save and Revert are enabled.
- The count shows real entries only: blank lines and lines starting with `#` (after trimming) are skipped.
- The textarea grows with its content from 3 to 12 lines, then scrolls inside. No `rows` attribute is needed.
- The textarea is always LTR and monospace, with no spellcheck.

### Sticky "reboot to apply" banner

```js
const banner = kitSticky({ message: 'Reboot to apply your changes.', action: 'Reboot', icon: 'rotate-ccw', onAction: reboot })
banner.hide()          // or kitStickyHide()
```

- There is only one banner. Calling `kitSticky` again replaces its text.
- It sits above the capsule nav on phones and at the bottom (next to the rail) on tablets. It enters and leaves with motion.
- While it shows, `body.kit-has-sticky` adds bottom padding to `.kit-main` and lifts toasts above it.

### Checkbox list card

```html
<div class="kit-list kit-rim kit-checklist">
  <label class="kit-row kit-check-row">
    <input type="checkbox" class="kit-check" value="com.example.app" checked>
    <span class="kit-row-body">
      <span class="kit-row-title"><bdi>App name</bdi></span>
      <span class="kit-row-desc kit-mono"><bdi>com.example.app</bdi></span>
    </span>
  </label>
  <!-- disabled: <input … disabled> (dims the row) -->
</div>
```

`kitChecked(listEl)` returns the values of the checked boxes. Listen to `change` on the list.

### Language sheet (any number of languages)

```js
const code = await kitLanguageSheet({
  title: 'Language',
  closeLabel: 'Close',
  languages: [{ code: 'ar_EG', name: 'العربية' }, { code: 'en_US', name: 'English' }, …],
  current: 'en_US'
})
if (code) switchLanguage(code)   // null when closed (X, scrim, Escape)
```

- The sheet is built in the kit and uses radio rows (`role="radio"`, keyboard: Enter or Space).
- It scrolls, so 11 or more languages fit. It scrolls the current language into view.
- For custom markup, use the same rows: `.kit-row.kit-radio-row[role=radio][aria-checked]` > `.kit-radio-code` + `.kit-row-body` + `.kit-radio` (with a `check` icon inside).
