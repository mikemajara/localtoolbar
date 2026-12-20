import {
  COMMENTING_ATTR,
  COMMENTS_SCRIPT_ID,
  LAYER_SCRIPT_ID,
  type ReviewStore,
  type ReviewThread,
} from "./types"

export function createEmptyStore(): ReviewStore {
  return {
    version: 1,
    nextNumber: 1,
    updatedAt: new Date().toISOString(),
    threads: [],
  }
}

export function normalizeStore(raw: unknown): ReviewStore {
  if (!raw || typeof raw !== "object") {
    return createEmptyStore()
  }
  const candidate = raw as Partial<ReviewStore>
  const threads: ReviewThread[] = Array.isArray(candidate.threads)
    ? candidate.threads
        .filter((item): item is ReviewThread => {
          return (
            Boolean(item) &&
            typeof item === "object" &&
            typeof item.id === "string" &&
            typeof item.number === "number" &&
            Array.isArray(item.messages)
          )
        })
        .map((item) => ({
          id: item.id,
          number: item.number,
          kind:
            item.kind === "area" || item.kind === "point"
              ? item.kind
              : "element",
          status:
            item.status === "resolved" || item.status === "needs-check"
              ? item.status
              : "open",
          selector: typeof item.selector === "string" ? item.selector : null,
          anchorId: typeof item.anchorId === "string" ? item.anchorId : null,
          tag: typeof item.tag === "string" ? item.tag : "screen",
          quote: typeof item.quote === "string" ? item.quote : null,
          offset:
            item.offset &&
            typeof item.offset.x === "number" &&
            typeof item.offset.y === "number"
              ? { x: item.offset.x, y: item.offset.y }
              : null,
          page:
            item.page &&
            typeof item.page.x === "number" &&
            typeof item.page.y === "number"
              ? { x: item.page.x, y: item.page.y }
              : { x: 40, y: 40 },
          rect:
            item.rect &&
            typeof item.rect.x === "number" &&
            typeof item.rect.y === "number" &&
            typeof item.rect.width === "number" &&
            typeof item.rect.height === "number"
              ? {
                  x: item.rect.x,
                  y: item.rect.y,
                  width: item.rect.width,
                  height: item.rect.height,
                }
              : null,
          messages: item.messages
            .filter(
              (msg) =>
                Boolean(msg) &&
                typeof msg.text === "string" &&
                typeof msg.author === "string"
            )
            .map((msg) => ({
              author: msg.author,
              at: typeof msg.at === "string" ? msg.at : "",
              text: msg.text,
            })),
        }))
    : []

  const maxNumber = threads.reduce(
    (max, thread) => (thread.number > max ? thread.number : max),
    0
  )
  const declaredNext =
    typeof candidate.nextNumber === "number" ? candidate.nextNumber : 1

  return {
    version: 1,
    nextNumber: Math.max(declaredNext, maxNumber + 1, 1),
    updatedAt:
      typeof candidate.updatedAt === "string"
        ? candidate.updatedAt
        : new Date().toISOString(),
    threads,
  }
}

export function readEmbeddedStore(doc: Document): ReviewStore {
  const script = doc.getElementById(COMMENTS_SCRIPT_ID)
  if (!script?.textContent?.trim()) {
    return createEmptyStore()
  }
  try {
    return normalizeStore(JSON.parse(script.textContent))
  } catch {
    return createEmptyStore()
  }
}

export function writeEmbeddedStoreToDom(doc: Document, store: ReviewStore): void {
  let script = doc.getElementById(COMMENTS_SCRIPT_ID) as HTMLScriptElement | null
  if (!script) {
    script = doc.createElement("script")
    script.type = "application/json"
    script.id = COMMENTS_SCRIPT_ID
    const layerScript = doc.getElementById(LAYER_SCRIPT_ID)
    if (layerScript?.parentNode) {
      layerScript.parentNode.insertBefore(script, layerScript)
    } else {
      doc.body.appendChild(script)
    }
  }
  script.textContent = `\n${serializeStore(store)}\n`
}

export function serializeStore(store: ReviewStore): string {
  // Escape closing script tags so user comments can never break the HTML block.
  return JSON.stringify(store, null, 2).replace(/<\//g, "<\\/")
}

const COMMENTS_BLOCK_RE =
  /<script\b(?=[^>]*\bid=["']localtoolbar-comments["'])[^>]*>[\s\S]*?<\/script>/i
const LAYER_SCRIPT_RE =
  /<script\b(?=[^>]*\bid=["']localtoolbar["'])[^>]*>/i

export function replaceEmbeddedStoreInHtml(
  rawHtml: string,
  store: ReviewStore
): string {
  const block = `<script type="application/json" id="${COMMENTS_SCRIPT_ID}">\n${serializeStore(store)}\n</script>`
  if (COMMENTS_BLOCK_RE.test(rawHtml)) {
    return rawHtml.replace(COMMENTS_BLOCK_RE, () => block)
  }
  if (LAYER_SCRIPT_RE.test(rawHtml)) {
    return rawHtml.replace(LAYER_SCRIPT_RE, (match) => `${block}\n${match}`)
  }
  if (/<\/body>/i.test(rawHtml)) {
    return rawHtml.replace(/<\/body>/i, (match) => `${block}\n${match}`)
  }
  return `${rawHtml}\n${block}\n`
}

export function formatMarkdownExport(
  store: ReviewStore,
  pageTitle: string,
  locationHint: string
): string {
  if (store.threads.length === 0) {
    return `No review comments on ${pageTitle || locationHint}.`
  }
  const lines: string[] = [
    `# Review Comments — ${pageTitle || "HTML Prototype"}`,
    `Source: \`${locationHint}\``,
    "",
  ]
  for (const thread of store.threads) {
    const target =
      thread.kind === "area"
        ? `Area (${Math.round(thread.rect?.width ?? 0)}×${Math.round(thread.rect?.height ?? 0)}px)`
        : thread.selector
          ? `\`${thread.selector}\``
          : `Screen (${Math.round(thread.page.x)}, ${Math.round(thread.page.y)})`
    const anchor = thread.anchorId ? ` · anchor \`${thread.anchorId}\`` : ""
    lines.push(
      `## #${thread.number} [${thread.status}] — ${target}${anchor}`
    )
    if (thread.quote) {
      lines.push(`> "${thread.quote}"`)
    }
    for (const message of thread.messages) {
      lines.push(`- **${message.author}:** ${message.text}`)
    }
    lines.push("")
  }
  return lines.join("\n").trimEnd()
}

export type PermissionStateLike = "granted" | "denied" | "prompt"

export interface FileSystemFileHandleLike {
  name: string
  getFile: () => Promise<File>
  createWritable: () => Promise<{
    write: (data: string) => Promise<void>
    close: () => Promise<void>
  }>
  queryPermission?: (descriptor?: { mode?: "read" | "readwrite" }) => Promise<PermissionStateLike>
  requestPermission?: (descriptor?: { mode?: "read" | "readwrite" }) => Promise<PermissionStateLike>
}

export interface FileSystemDirectoryHandleLike {
  name: string
  getDirectoryHandle: (
    name: string,
    options?: { create?: boolean }
  ) => Promise<FileSystemDirectoryHandleLike>
  getFileHandle: (
    name: string,
    options?: { create?: boolean }
  ) => Promise<FileSystemFileHandleLike>
  queryPermission?: (descriptor?: { mode?: "read" | "readwrite" }) => Promise<PermissionStateLike>
  requestPermission?: (descriptor?: { mode?: "read" | "readwrite" }) => Promise<PermissionStateLike>
}

interface PickerWindow extends Window {
  showOpenFilePicker?: (options?: {
    multiple?: boolean
    types?: Array<{
      description?: string
      accept: Record<string, string[]>
    }>
  }) => Promise<FileSystemFileHandleLike[]>
  showDirectoryPicker?: (options?: {
    id?: string
    mode?: "read" | "readwrite"
  }) => Promise<FileSystemDirectoryHandleLike>
}

export function supportsFileSystemAccess(win: Window = window): boolean {
  const pickerWin = win as PickerWindow
  return typeof pickerWin.showOpenFilePicker === "function"
}

export function supportsDirectoryAccess(win: Window = window): boolean {
  const pickerWin = win as PickerWindow
  return typeof pickerWin.showDirectoryPicker === "function"
}

export function getSuggestedFilename(win: Window = window): string {
  const segment = win.location.pathname.split("/").filter(Boolean).pop()
  if (segment && /\.html?$/i.test(segment)) {
    return decodeURIComponent(segment)
  }
  return "index.html"
}

export function getLocalFilePath(
  loc: Pick<Location, "protocol" | "pathname"> = window.location
): string | null {
  if (loc.protocol !== "file:") {
    return null
  }
  let decoded = loc.pathname
  try {
    decoded = decodeURIComponent(loc.pathname)
  } catch {
    // Keep raw pathname if percent-decoding fails.
  }
  // Normalize Windows file URLs like /C:/Users/... -> C:/Users/...
  if (/^\/[A-Za-z]:\//.test(decoded)) {
    decoded = decoded.slice(1)
  }
  return decoded || null
}

export async function pickHtmlFileHandle(
  win: Window = window
): Promise<FileSystemFileHandleLike | null> {
  const pickerWin = win as PickerWindow
  if (!pickerWin.showOpenFilePicker) {
    return null
  }
  const [handle] = await pickerWin.showOpenFilePicker({
    multiple: false,
    types: [
      {
        description: "HTML prototype",
        accept: { "text/html": [".html", ".htm"] },
      },
    ],
  })
  return handle ?? null
}

export async function pickPrototypeDirectoryHandle(
  win: Window = window
): Promise<FileSystemDirectoryHandleLike | null> {
  const pickerWin = win as PickerWindow
  if (!pickerWin.showDirectoryPicker) {
    return null
  }
  return pickerWin.showDirectoryPicker({
    id: "localtoolbar",
    mode: "readwrite",
  })
}

export function getCandidateRelativePaths(
  pathname: string,
  dirName?: string
): string[][] {
  const rawSegments = pathname
    .split("/")
    .filter(Boolean)
    .map((part) => {
      try {
        return decodeURIComponent(part)
      } catch {
        return part
      }
    })

  const endsWithSlash = pathname.endsWith("/")
  const segments =
    rawSegments.length === 0
      ? ["index.html"]
      : endsWithSlash
        ? [...rawSegments, "index.html"]
        : /\.html?$/i.test(rawSegments[rawSegments.length - 1])
          ? rawSegments
          : [...rawSegments, "index.html"]

  const candidates: string[][] = []
  const seen = new Set<string>()
  const pushCandidate = (parts: string[]) => {
    if (parts.length === 0) return
    const key = parts.join("/")
    if (!seen.has(key)) {
      seen.add(key)
      candidates.push(parts)
    }
  }

  // If the picked folder name appears in the URL path, prefer the path relative to it.
  if (dirName) {
    const idx = segments.lastIndexOf(dirName)
    if (idx !== -1 && idx < segments.length - 1) {
      pushCandidate(segments.slice(idx + 1))
    }
  }

  // Direct relative path from server root (e.g. /flows/step2.html -> flows/step2.html)
  pushCandidate(segments)

  // Fallback: basename directly in the picked folder (e.g. step2.html)
  pushCandidate([segments[segments.length - 1]])

  // Handle extensionless routes like /detail -> detail.html
  const last = rawSegments[rawSegments.length - 1]
  if (last && !endsWithSlash && !/\.html?$/i.test(last)) {
    const withHtml = [...rawSegments.slice(0, -1), `${last}.html`]
    pushCandidate(withHtml)
    pushCandidate([`${last}.html`])
  }

  return candidates
}

async function resolveSegments(
  dirHandle: FileSystemDirectoryHandleLike,
  parts: string[]
): Promise<FileSystemFileHandleLike | null> {
  try {
    let current = dirHandle
    for (let i = 0; i < parts.length - 1; i++) {
      current = await current.getDirectoryHandle(parts[i], { create: false })
    }
    return await current.getFileHandle(parts[parts.length - 1], { create: false })
  } catch {
    return null
  }
}

export async function resolveFileHandleInDirectory(
  dirHandle: FileSystemDirectoryHandleLike,
  pathname: string
): Promise<FileSystemFileHandleLike | null> {
  const candidates = getCandidateRelativePaths(pathname, dirHandle.name)
  for (const parts of candidates) {
    const found = await resolveSegments(dirHandle, parts)
    if (found) {
      return found
    }
  }
  return null
}

const IDB_NAME = "localtoolbar-fs"
const IDB_STORE = "handles"
const DIR_HANDLE_KEY = "prototype-dir"

function openHandleDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") {
    return Promise.resolve(null)
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1)
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE)
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function loadSavedDirectoryHandle(): Promise<FileSystemDirectoryHandleLike | null> {
  const db = await openHandleDb()
  if (!db) return null
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly")
      const req = tx.objectStore(IDB_STORE).get(DIR_HANDLE_KEY)
      req.onsuccess = () => {
        const result = req.result as FileSystemDirectoryHandleLike | undefined
        resolve(result && typeof result.getFileHandle === "function" ? result : null)
      }
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function saveDirectoryHandle(
  handle: FileSystemDirectoryHandleLike
): Promise<void> {
  const db = await openHandleDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite")
      tx.objectStore(IDB_STORE).put(handle, DIR_HANDLE_KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export async function clearSavedDirectoryHandle(): Promise<void> {
  const db = await openHandleDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite")
      tx.objectStore(IDB_STORE).delete(DIR_HANDLE_KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export async function writeStoreToFileHandle(
  handle: FileSystemFileHandleLike,
  store: ReviewStore
): Promise<void> {
  const file = await handle.getFile()
  const source = await file.text()
  const updated = replaceEmbeddedStoreInHtml(source, store)
  const writable = await handle.createWritable()
  await writable.write(updated)
  await writable.close()
}

export function buildCleanDocumentSnapshot(
  doc: Document,
  store: ReviewStore,
  hostTag: string
): string {
  const clone = doc.documentElement.cloneNode(true) as HTMLElement
  for (const node of clone.querySelectorAll(hostTag)) {
    node.remove()
  }
  // Remove transient state markers added by localtoolbar on the root element.
  clone.removeAttribute(COMMENTING_ATTR)
  const doctype = doc.doctype ? `<!DOCTYPE ${doc.doctype.name}>\n` : "<!DOCTYPE html>\n"
  const serialized = `${doctype}${clone.outerHTML}`
  return replaceEmbeddedStoreInHtml(serialized, store)
}

export function triggerHtmlDownload(
  doc: Document,
  filename: string,
  htmlContent: string
): void {
  const blob = new Blob([htmlContent], { type: "text/html;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const link = doc.createElement("a")
  link.href = url
  link.download = filename
  doc.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
