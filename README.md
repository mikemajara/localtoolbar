# LocalToolbar

Zero-server contextual review comments embedded directly in local HTML prototypes.

Pin numbered `#N` comments onto elements or regions in any local `.html` file, save them straight back into `<script id="localtoolbar-comments">`, and let your coding agent read, edit, and reply in place.

## Install the skill

```bash
npx skills add mikemajara/localtoolbar
```

## Shortcuts & URL flags

- **`C`** — toggle comment mode (click an element, or drag to select an area)
- **`H`** — show or hide comment pins
- **`⌘S` / `Ctrl+S`** — save comments into the HTML file (in Chromium on `http://localhost`, grants folder-level access once via `showDirectoryPicker` + IndexedDB so every `.html` page in the prototype folder auto-saves with zero extra prompts; falls back to single-file picker or Download HTML on `file://`, Safari, and Firefox)
- **`⌘.` / `Ctrl+.`** — hide or show the entire toolbar and all pins
- **`?localtoolbar=0`** — open a local file completely clean without mounting the overlay
- **`?localtoolbar=1`** — enable the overlay on `https://` URLs (dormant on `https://` by default)
- **Print / PDF** — hidden automatically via `@media print`

## CLI helper

```bash
node skills/localtoolbar/scripts/localtoolbar.mjs attach prototype.html --mode inline
node skills/localtoolbar/scripts/localtoolbar.mjs attach page.html --mode linked
node skills/localtoolbar/scripts/localtoolbar.mjs strip prototype.html --strip-ids --remove-script
```

## Development

```bash
npm install
npm run typecheck
npm test
npm run build
```

`npm run build` compiles `src/entry.ts` into `dist/localtoolbar.js`, refreshes `skills/localtoolbar/references/localtoolbar.js`, and generates `demo.html`.

## Credits

Built on ideas from the [Vercel Toolbar](https://vercel.com/docs/vercel-toolbar) and inspired by Benji Taylor's [Agentation](https://www.agentation.com) ([Feb 15, 2026 post](https://x.com/benjitaylor/status/2023142545241575730)).

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for bundled library licenses.
