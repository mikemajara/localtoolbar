import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import * as esbuild from "esbuild"

const __dirname = dirname(fileURLToPath(import.meta.url))
const rootDir = resolve(__dirname, "..")
const distDir = resolve(rootDir, "dist")
const skillRefDir = resolve(rootDir, "skills/localtoolbar/references")
mkdirSync(distDir, { recursive: true })
mkdirSync(skillRefDir, { recursive: true })

const result = await esbuild.build({
  entryPoints: [resolve(rootDir, "src/entry.ts")],
  bundle: true,
  format: "iife",
  target: ["es2022"],
  minify: true,
  write: false,
})

const bundleCode = result.outputFiles[0].text
writeFileSync(resolve(distDir, "localtoolbar.js"), bundleCode, "utf8")
writeFileSync(resolve(skillRefDir, "localtoolbar.js"), bundleCode, "utf8")

const seedComments = {
  version: 1,
  nextNumber: 3,
  updatedAt: "2026-12-15T19:00:00.000Z",
  threads: [
    {
      id: "t_1",
      number: 1,
      kind: "element",
      status: "open",
      selector: '[data-localtoolbar-id="hero-cta"]',
      anchorId: "hero-cta",
      tag: "#hero-cta",
      quote: "Publish release",
      offset: { x: 0.96, y: 0.1 },
      page: { x: 820, y: 120 },
      rect: null,
      messages: [
        {
          author: "reviewer",
          at: "2026-12-15T18:52:00.000Z",
          text: "Primary CTA feels slightly heavy next to the title — try tighter horizontal padding and a crisp hairline border.",
        },
      ],
    },
    {
      id: "t_2",
      number: 2,
      kind: "element",
      status: "needs-check",
      selector: '[data-localtoolbar-id="metric-latency"]',
      anchorId: "metric-latency",
      tag: "#metric-latency",
      quote: "p95 Latency 142 ms",
      offset: { x: 0.72, y: 0.22 },
      page: { x: 340, y: 240 },
      rect: null,
      messages: [
        {
          author: "reviewer",
          at: "2026-12-15T18:55:00.000Z",
          text: "Use tabular numbers so the ms value aligns cleanly across cards.",
        },
        {
          author: "agent",
          at: "2026-12-15T18:58:00.000Z",
          text: "Added font-variant-numeric: tabular-nums on all metric figures. Let me know if the weight feels right.",
        },
      ],
    },
  ],
}

const safeInlineJs = bundleCode.replace(/<\/script>/gi, "<\\/script>")
const safeCommentsJson = JSON.stringify(seedComments, null, 2).replace(
  /<\//g,
  "<\\/"
)

const demoHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>LocalToolbar Demo — In-File Prototype Comments</title>
  <style>
    :root {
      --bg: #f8f8f7;
      --surface: #ffffff;
      --border: #e7e5e4;
      --ink: #18181b;
      --muted: #52525b;
      --accent: #18181b;
      --green: #15803d;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      background: var(--bg);
      color: var(--ink);
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .shell {
      display: grid;
      grid-template-columns: 220px 1fr;
      min-height: 100vh;
    }
    .sidebar {
      background: var(--surface);
      border-right: 1px solid var(--border);
      padding: 20px 16px;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-weight: 600;
      font-size: 14px;
      letter-spacing: -0.01em;
    }
    .brand-mark {
      width: 24px;
      height: 24px;
      border-radius: 7px;
      background: var(--ink);
      color: #fff;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      font-weight: 700;
    }
    .nav {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .nav a {
      text-decoration: none;
      color: var(--muted);
      font-size: 13.5px;
      font-weight: 500;
      padding: 8px 10px;
      border-radius: 8px;
      transition: background-color 140ms ease, color 140ms ease;
    }
    .nav a[aria-current="page"] {
      background: #f4f4f5;
      color: var(--ink);
      font-weight: 600;
    }
    .nav a:hover {
      background: #f4f4f5;
      color: var(--ink);
    }
    .main {
      padding: 32px 40px 96px;
      max-width: 1040px;
      width: 100%;
    }
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 28px;
    }
    .topbar h1 {
      margin: 0;
      font-size: 22px;
      line-height: 28px;
      letter-spacing: -0.02em;
    }
    .topbar p {
      margin: 4px 0 0;
      font-size: 13.5px;
      color: var(--muted);
    }
    .cta-row {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .btn {
      height: 36px;
      padding: 0 14px;
      border-radius: 9px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--ink);
      font: inherit;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn.primary {
      background: var(--accent);
      border-color: var(--accent);
      color: #ffffff;
    }
    .metrics {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 18px 20px;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
    }
    .metric-label {
      font-size: 12px;
      font-weight: 500;
      color: var(--muted);
      margin-bottom: 10px;
    }
    .metric-value {
      font-size: 28px;
      line-height: 32px;
      font-weight: 650;
      letter-spacing: -0.03em;
      font-variant-numeric: tabular-nums;
    }
    .metric-delta {
      margin-top: 8px;
      font-size: 12px;
      color: var(--green);
      font-weight: 500;
    }
    .table-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      overflow: hidden;
    }
    .table-head {
      padding: 16px 20px;
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .table-head h2 {
      margin: 0;
      font-size: 14px;
      font-weight: 600;
    }
    .hint-pill {
      font-size: 12px;
      color: var(--muted);
      background: #f4f4f5;
      padding: 4px 10px;
      border-radius: 9999px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13.5px;
    }
    th, td {
      text-align: left;
      padding: 12px 20px;
      border-bottom: 1px solid #f4f4f5;
    }
    th {
      font-size: 12px;
      font-weight: 500;
      color: var(--muted);
      background: #fcfcfb;
    }
    tr:last-child td { border-bottom: 0; }
    .badge {
      display: inline-flex;
      align-items: center;
      padding: 2px 8px;
      border-radius: 9999px;
      font-size: 11.5px;
      font-weight: 600;
      background: #ecfdf5;
      color: #15803d;
    }
    .badge.draft {
      background: #fef3c7;
      color: #92400e;
    }
    @media (max-width: 780px) {
      .shell { grid-template-columns: 1fr; }
      .sidebar { border-right: 0; border-bottom: 1px solid var(--border); }
      .metrics { grid-template-columns: 1fr; }
      .main { padding: 20px 18px 96px; }
    }
  </style>
</head>
<body>
  <div class="shell">
    <aside class="sidebar" data-localtoolbar-id="sidebar-nav">
      <div class="brand">
        <span class="brand-mark">L</span>
        <span>LocalToolbar Demo</span>
      </div>
      <nav class="nav" aria-label="Prototype sections">
        <a href="#overview" aria-current="page">Overview</a>
        <a href="#flows">User flows</a>
        <a href="#tokens">Motion tokens</a>
        <a href="#handoff">Component handoff</a>
      </nav>
    </aside>

    <main class="main">
      <header class="topbar">
        <div data-localtoolbar-id="page-heading">
          <h1>Prototype review workspace</h1>
          <p>Click the bottom-right bubble (or drag from it) to pin numbered comments. Press <strong>C</strong> to comment, <strong>H</strong> to hide pins, or <strong>⌘.</strong> to hide everything.</p>
        </div>
        <div class="cta-row">
          <button type="button" class="btn" data-localtoolbar-id="secondary-cta">Preview states</button>
          <button type="button" class="btn primary" data-localtoolbar-id="hero-cta">Publish release</button>
        </div>
      </header>

      <section class="metrics" aria-label="Prototype metrics">
        <article class="card" data-localtoolbar-id="metric-latency">
          <div class="metric-label">p95 Latency</div>
          <div class="metric-value">142 ms</div>
          <div class="metric-delta">−18 ms vs last build</div>
        </article>
        <article class="card" data-localtoolbar-id="metric-completion">
          <div class="metric-label">Flow completion</div>
          <div class="metric-value">94.2%</div>
          <div class="metric-delta">+3.4% after toolbar polish</div>
        </article>
        <article class="card" data-localtoolbar-id="metric-bundle">
          <div class="metric-label">Prototype weight</div>
          <div class="metric-value">Single file</div>
          <div class="metric-delta">Zero server · works offline</div>
        </article>
      </section>

      <section class="table-card" data-localtoolbar-id="recent-iterations">
        <div class="table-head">
          <h2>Recent iterations</h2>
          <span class="hint-pill">Drag to select a region in Comment mode</span>
        </div>
        <table>
          <thead>
            <tr>
              <th>Exploration</th>
              <th>Focus</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Toolbar micro-interactions</td>
              <td>Origin-aware popover + instant tooltip handoff</td>
              <td><span class="badge">Ready</span></td>
            </tr>
            <tr>
              <td>Hide everything mode</td>
              <td>⌘. / Ctrl+. hides bubble + pins; ?localtoolbar=0 opens clean</td>
              <td><span class="badge">Ready</span></td>
            </tr>
            <tr>
              <td>In-file JSON persistence</td>
              <td>Surgical save to &lt;script id="localtoolbar-comments"&gt;</td>
              <td><span class="badge draft">Testing</span></td>
            </tr>
          </tbody>
        </table>
      </section>
    </main>
  </div>

<script type="application/json" id="localtoolbar-comments">
${safeCommentsJson}
</script>
<script id="localtoolbar">
${safeInlineJs}
</script>
</body>
</html>
`

writeFileSync(resolve(rootDir, "demo.html"), demoHtml, "utf8")

console.log(
  `Built dist/localtoolbar.js + skills/localtoolbar/references/localtoolbar.js (${(Buffer.byteLength(bundleCode) / 1024).toFixed(1)} KB) and demo.html (${(Buffer.byteLength(demoHtml) / 1024).toFixed(1)} KB)`
)
