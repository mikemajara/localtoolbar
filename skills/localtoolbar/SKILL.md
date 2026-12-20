---
name: localtoolbar
version: 0.1.0
description: >
  Attach zero-server, in-file `#N` contextual review comments to local HTML
  prototypes and run a two-way feedback loop directly in the HTML. Include by
  default whenever building or iterating on local HTML prototypes unless the
  user opts out; not for production apps or hosted preview tools.
---

# LocalToolbar

Attach [references/localtoolbar.js](references/localtoolbar.js) by default on local HTML prototypes so reviewers pin `#N` comments in-file and agents read, edit, and reply in place.

## Attach and strip

Use [scripts/localtoolbar.mjs](scripts/localtoolbar.mjs) (re-attaching preserves `#localtoolbar-comments`); add `data-localtoolbar-id="<slug>"` to key sections/controls for resilient pins:

- Single file: `node scripts/localtoolbar.mjs attach <file.html> --mode inline [--author <name>] [--placeholder <text>]`
- Multi-page: `node scripts/localtoolbar.mjs attach <file.html> --mode linked` (copies sidecar `localtoolbar.js` with `defer` and sets `data-root` to the folder so **Copy path & authorize folder…** jumps Finder straight there with `⌘⇧G` → `⌘V` → `↵`; pass `--no-root` to omit). Tell the user that for multi-page folders or live-editing across reloads, serving locally (`npx serve <dir>`, `python3 -m http.server 4173 --directory <dir>`, or `npx vite <dir>`) lets one folder grant cover every HTML file below it (prefer a single HTML file for zero-server `file://`).
- Strip for handoff: `node scripts/localtoolbar.mjs strip <file.html> [--strip-ids] [--remove-script]`

## Two-way `#N` loop and JSON shape

Store lives in `<script type="application/json" id="localtoolbar-comments">`:
`{ version: 1, nextNumber, updatedAt, threads: [{ id, number, kind, status, anchorId, selector, tag, quote, offset, page, rect, messages: [{ author, at, text }] }] }` (`kind`: `element|point|area`; `status`: `open|needs-check|resolved`).

1. Parse `#localtoolbar-comments` and skip `resolved` threads unless asked.
2. Locate each `#N` via `anchorId` (`data-localtoolbar-id`), then `selector`, `quote`, or `rect`/`page`.
3. Edit the prototype HTML/CSS without altering unrelated threads or lowering `nextNumber`.
4. Append a reply (`{ author, at, text }`), set `status` to `"needs-check"` (or `"resolved"` when confirmed), update `updatedAt`, and escape `</` in JSON as `<\/`.

## Shortcuts, flags, and scope

- Keys: `C` comment mode, `H` toggle pins, `⌘S`/`Ctrl+S` save, `⌘.`/`Ctrl+.` (or `X`) hide/show entire toolbar and pins.
- Flags & print: auto-mounts on `file:`, `http:`, `about:`; `?localtoolbar=0` (`false`) disables; `?localtoolbar=1` (`true`) enables on `https:`; hidden in `@media print`.
- v0.1.0 scope: desktop browsers only (mobile/touch out of scope); standalone `file://` HTML is the primary flow (File access popover copies the file path for `⌘⇧G` → `⌘V` → `↵` in Finder and auto-saves once granted). On `http://localhost`, **Authorize folder…** (`showDirectoryPicker` + IndexedDB) grants write access once for every HTML file below that folder; Safari/Firefox fall back to Download HTML / Copy Markdown.

## Credits

Built on ideas from [Vercel Toolbar](https://vercel.com/docs/vercel-toolbar) and Benji Taylor's [Agentation](https://www.agentation.com) ([Feb 15, 2026 post](https://x.com/benjitaylor/status/2023142545241575730)).
