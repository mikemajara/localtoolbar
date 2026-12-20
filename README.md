# LocalToolbar

Zero-server contextual review comments embedded directly in local HTML prototypes.

Pin numbered `#N` comments onto elements or regions in any local `.html` file, save them straight back into `<script id="localtoolbar-comments">`, and let your coding agent read, edit, and reply in place.

## Install the skill

```bash
npx skills add mikemajara/localtoolbar
```

## Opening & saving prototypes

- **Single-file HTML (zero-server default):** Double-click the `.html` file (`file://`). Click **Save** once → **Copy path & pick file…** (`⌘⇧G` → `⌘V` → `↵` in Finder) and comments auto-save for the session. Put multi-screen flows in one HTML file (client-side view/tab switching) if you want zero-server saving across views.
- **Multi-file folders & live editing across reloads:** Browsers isolate `file://` pages across navigations and reloads. For multi-page folders (or when live-editing an HTML prototype), serve the folder locally so one **Authorize folder…** grant persists across every `.html` page, subfolder, and reload. Attaching with `--mode linked` automatically embeds `data-root` so the popover shows **Copy path & authorize folder…** (`⌘⇧G` → `⌘V` → `↵` in Finder) even when an agent starts the server for you (`strip` removes it before handoff):

```bash
npx serve ./my-prototype
# or built into macOS (no Node needed):
python3 -m http.server 4173 --directory ./my-prototype
# or with live reload:
npx vite ./my-prototype
```

## Shortcuts & URL flags

- **`C`** — toggle comment mode (click an element, or drag to select an area)
- **`H`** — show or hide comment pins
- **`⌘S` / `Ctrl+S`** — check write permissions and save comments into the HTML file:
  - On standalone `file://` HTML (primary zero-server flow): click Save to open the File access popover, click **Copy path & pick file…**, and jump straight to the file in Finder (`⌘⇧G` → `⌘V` → `↵`). Once granted, comments auto-save in place for the session.
  - On multi-page prototypes served over `http://localhost` (e.g. Vite / local dev server): click **Authorize folder…** once (`showDirectoryPicker` + IndexedDB) so every HTML file below that folder auto-saves with zero extra prompts.
  - In Safari / Firefox: falls back to **Download copy** or **Copy Markdown**.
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
