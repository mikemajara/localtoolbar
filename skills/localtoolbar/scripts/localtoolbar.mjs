#!/usr/bin/env node
import { copyFileSync, existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs"
import { dirname, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = dirname(fileURLToPath(import.meta.url))
const bundleCandidates = [
  resolve(__dirname, "../references/localtoolbar.js"),
  resolve(__dirname, "../../../dist/localtoolbar.js"),
]

const COMMENTS_RE =
  /\n?<script\b(?=[^>]*\bid=["']localtoolbar-comments["'])[^>]*>[\s\S]*?<\/script>/gi
const LAYER_RE =
  /\n?<script\b(?=[^>]*\bid=["']localtoolbar["'])[^>]*>[\s\S]*?<\/script>/gi

function findBundlePath() {
  for (const candidate of bundleCandidates) {
    if (existsSync(candidate)) return candidate
  }
  throw new Error(
    `Could not find localtoolbar.js bundle in ${bundleCandidates.join(" or ")}`
  )
}

function usage() {
  console.error(`Usage:
  node localtoolbar.mjs attach <file.html> [--mode inline|linked] [--author <name>] [--placeholder <text>] [--root <dir>] [--local-path] [--no-root]
  node localtoolbar.mjs strip  <file.html> [--strip-ids] [--remove-script]`)
  process.exit(1)
}

function escapeAttr(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
}

function parseFlags(args) {
  const flags = {}
  const positional = []
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (
      arg === "--strip-ids" ||
      arg === "--remove-script" ||
      arg === "--local-path" ||
      arg === "--no-root"
    ) {
      flags[arg.slice(2)] = true
    } else if (arg.startsWith("--")) {
      const key = arg.slice(2)
      const next = args[i + 1]
      if (next === undefined || next.startsWith("--")) {
        usage()
      }
      flags[key] = next
      i++
    } else {
      positional.push(arg)
    }
  }
  return { flags, positional }
}

function extractExistingCommentsBlock(html) {
  const match = html.match(
    /<script\b(?=[^>]*\bid=["']localtoolbar-comments["'])[^>]*>[\s\S]*?<\/script>/i
  )
  return match ? match[0] : null
}

function defaultCommentsBlock() {
  const store = {
    version: 1,
    nextNumber: 1,
    updatedAt: new Date().toISOString(),
    threads: [],
  }
  return `<script type="application/json" id="localtoolbar-comments">\n${JSON.stringify(store, null, 2)}\n</script>`
}

function attach(targetPath, flags) {
  const absTarget = resolve(targetPath)
  const mode = flags.mode ?? "inline"
  if (mode !== "inline" && mode !== "linked") {
    throw new Error(`Invalid --mode "${mode}". Expected "inline" or "linked".`)
  }

  const rawHtml = readFileSync(absTarget, "utf8")
  const existingComments = extractExistingCommentsBlock(rawHtml)
  const commentsBlock = existingComments ?? defaultCommentsBlock()

  const cleaned = rawHtml.replace(COMMENTS_RE, "").replace(LAYER_RE, "")
  const bundlePath = findBundlePath()

  const attrs = ['id="localtoolbar"']
  if (flags.author) attrs.push(`data-author="${escapeAttr(flags.author)}"`)
  if (flags.placeholder) {
    attrs.push(`data-placeholder="${escapeAttr(flags.placeholder)}"`)
  }
  const rootDir = flags.root
    ? resolve(flags.root)
    : !flags["no-root"] && (mode === "linked" || flags["local-path"])
      ? dirname(absTarget)
      : null
  if (rootDir) {
    attrs.push(`data-root="${escapeAttr(rootDir)}"`)
  }

  let scriptTag
  if (mode === "linked") {
    const targetDir = dirname(absTarget)
    const destJs = resolve(targetDir, "localtoolbar.js")
    if (resolve(bundlePath) !== destJs) {
      copyFileSync(bundlePath, destJs)
    }
    const rel = relative(targetDir, destJs).replace(/\\/g, "/")
    const src = rel.startsWith(".") ? rel : `./${rel}`
    scriptTag = `<script ${attrs.join(" ")} src="${src}" defer></script>`
  } else {
    const code = readFileSync(bundlePath, "utf8").replace(/<\/script>/gi, "<\\/script>")
    scriptTag = `<script ${attrs.join(" ")}>\n${code}\n</script>`
  }

  const injection = `\n${commentsBlock}\n${scriptTag}\n`
  const output = /<\/body>/i.test(cleaned)
    ? cleaned.replace(/<\/body>/i, (match) => `${injection}${match}`)
    : `${cleaned}${injection}`

  writeFileSync(absTarget, output, "utf8")
  console.log(
    `Attached localtoolbar (${mode}) to ${absTarget}${existingComments ? " (preserved existing comments)" : ""}`
  )
}

function strip(targetPath, flags) {
  const absTarget = resolve(targetPath)
  const rawHtml = readFileSync(absTarget, "utf8")
  let cleaned = rawHtml.replace(COMMENTS_RE, "").replace(LAYER_RE, "")
  if (flags["strip-ids"]) {
    cleaned = cleaned.replace(/\s+data-localtoolbar-id=(?:"[^"]*"|'[^']*')/gi, "")
  }
  writeFileSync(absTarget, cleaned, "utf8")

  if (flags["remove-script"]) {
    const sidecar = resolve(dirname(absTarget), "localtoolbar.js")
    if (existsSync(sidecar) && sidecar !== resolve(findBundlePath())) {
      unlinkSync(sidecar)
    }
  }
  console.log(`Stripped localtoolbar from ${absTarget}`)
}

const [command, ...rest] = process.argv.slice(2)
const { flags, positional } = parseFlags(rest)
const target = positional[0]

if (!command || !target) {
  usage()
}

if (command === "attach") {
  attach(target, flags)
} else if (command === "strip") {
  strip(target, flags)
} else {
  usage()
}
