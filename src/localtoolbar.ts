import "@ui-sdk/web/alert-dialog"
import "@ui-sdk/web/button"
import "@ui-sdk/web/field"
import "@ui-sdk/web/popover"
import "@ui-sdk/web/textarea"
import "@ui-sdk/web/toast"
import "@ui-sdk/web/toggle"
import "@ui-sdk/web/toolbar"
import "@ui-sdk/web/tooltip"

import { createToaster, registerShortcut } from "@ui-sdk/web"
import type { UiAlertDialogElement } from "@ui-sdk/web/alert-dialog"
import type { UiButtonElement } from "@ui-sdk/web/button"
import type { UiPopoverElement } from "@ui-sdk/web/popover"
import type { UiTextareaElement } from "@ui-sdk/web/textarea"
import type { UiToastRegionElement } from "@ui-sdk/web/toast"
import type { UiToggleElement } from "@ui-sdk/web/toggle"
import type { UiTooltipElement } from "@ui-sdk/web/tooltip"

import { icons } from "./icons"
import {
  buildSelector,
  describeElementTag,
  elementFromViewportPoint,
  extractElementQuote,
  resolveThreadViewportPosition,
} from "./selectors"
import {
  buildCleanDocumentSnapshot,
  clearSavedDirectoryHandle,
  formatMarkdownExport,
  getLocalFilePath,
  getSuggestedFilename,
  loadSavedDirectoryHandle,
  pickHtmlFileHandle,
  pickPrototypeDirectoryHandle,
  readEmbeddedStore,
  resolveFileHandleInDirectory,
  saveDirectoryHandle,
  supportsDirectoryAccess,
  supportsFileSystemAccess,
  triggerHtmlDownload,
  writeEmbeddedStoreToDom,
  writeStoreToFileHandle,
  type FileSystemDirectoryHandleLike,
  type FileSystemFileHandleLike,
} from "./storage"
import { LOCALTOOLBAR_STYLES } from "./styles"
import {
  ANCHOR_ATTR,
  COMMENTING_ATTR,
  HOST_TAG,
  LAYER_SCRIPT_ID,
  type ReviewRect,
  type ReviewStore,
  type ReviewThread,
} from "./types"

export interface LocalToolbarOptions {
  author?: string
  placeholder?: string
  rootPath?: string
  defaultExpanded?: boolean
  shadow?: boolean
}

export function readScriptOptions(
  doc: Document = document
): LocalToolbarOptions {
  const script =
    doc.getElementById(LAYER_SCRIPT_ID) ??
    (doc.currentScript instanceof HTMLScriptElement ? doc.currentScript : null) ??
    doc.querySelector<HTMLScriptElement>('script[src*="localtoolbar"]')
  if (!script) {
    return {}
  }
  const author = script.getAttribute("data-author")?.trim()
  const placeholder = script.getAttribute("data-placeholder")?.trim()
  const rootPath = script.getAttribute("data-root")?.trim()
  return {
    ...(author ? { author } : {}),
    ...(placeholder ? { placeholder } : {}),
    ...(rootPath ? { rootPath } : {}),
  }
}

export interface LocalToolbarHandle {
  host: HTMLElement
  root: ShadowRoot | HTMLElement
  getStore: () => ReviewStore
  setCommenting: (active: boolean) => void
  expandToolbar: (expanded: boolean) => void
  setHidden: (hidden: boolean, options?: { notify?: boolean }) => void
  isHidden: () => boolean
  openThread: (threadId: string) => void
  destroy: () => void
}

interface DraftTarget {
  kind: "element" | "point" | "area"
  selector: string | null
  anchorId: string | null
  tag: string
  quote: string | null
  offset: { x: number; y: number } | null
  page: { x: number; y: number }
  rect: ReviewRect | null
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function isMacPlatform(): boolean {
  if (typeof navigator === "undefined") return true
  const platform = navigator.platform || navigator.userAgent || ""
  return /mac|iphone|ipad|ipod/i.test(platform)
}

function formatTime(iso: string): string {
  if (!iso) {
    return ""
  }
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return ""
  }
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
}

function statusLabel(status: ReviewThread["status"]): string {
  if (status === "resolved") return "Resolved"
  if (status === "needs-check") return "Needs check"
  return "Open"
}

export function mountLocalToolbar(
  options: LocalToolbarOptions = {}
): LocalToolbarHandle {
  const existing = document.querySelector<HTMLElement>(HOST_TAG)
  if (existing) {
    existing.remove()
  }

  const author = options.author?.trim() || "reviewer"
  const placeholder = options.placeholder?.trim() || "Add feedback…"
  const rootPath = options.rootPath?.trim() || null
  const useShadow = options.shadow !== false
  const modKey = isMacPlatform() ? "⌘" : "Ctrl+"
  const store: ReviewStore = readEmbeddedStore(document)
  const toaster = createToaster({ duration: 3000 })

  const host = document.createElement(HOST_TAG)
  host.setAttribute("data-localtoolbar", "true")
  const root: ShadowRoot | HTMLElement = useShadow
    ? host.attachShadow({ mode: "open" })
    : host

  const styleEl = document.createElement("style")
  styleEl.textContent = LOCALTOOLBAR_STYLES
  root.appendChild(styleEl)

  const uid = `lt-${Math.random().toString(36).slice(2, 8)}`
  const tipId = `${uid}-tip`
  const popoverId = `${uid}-popover`
  const savePopoverId = `${uid}-save-popover`
  const canWriteFiles = supportsFileSystemAccess(window) || supportsDirectoryAccess(window)

  const defaultSaveTooltip = canWriteFiles
    ? `File access & save — permission needed (${modKey}S)`
    : `Download HTML with comments (${modKey}S)`

  const container = document.createElement("div")
  container.className = "lt-overlay"
  container.innerHTML = `
    <div class="lt-capture" hidden></div>
    <div class="lt-highlight" hidden><span class="lt-highlight-tag"></span></div>
    <div class="lt-marquee" hidden></div>
    <div class="lt-cursor" hidden>
      <span class="lt-cursor-bubble">1</span>
      <span class="lt-cursor-hint" hidden></span>
    </div>
    <div class="lt-pins"></div>

    <div class="lt-dock">
      <div class="lt-bubble-wrap">
        <ui-tooltip-trigger for="${tipId}" payload="LocalToolbar — click to open or drag to pin (${modKey}. to hide)">
          <ui-button data-lt="bubble">
            <button type="button" class="lt-bubble-btn" aria-label="Open review toolbar or drag to place comment">
              ${icons.bubble()}
              <span class="lt-bubble-badge" hidden>0</span>
            </button>
          </ui-button>
        </ui-tooltip-trigger>
      </div>

      <ui-toolbar class="lt-toolbar" aria-label="Review comments toolbar" hidden>
        <ui-tooltip-trigger for="${tipId}" payload="Comment mode (C) — click or drag onto page">
          <ui-toggle data-lt="comment-toggle">
            <button type="button" class="lt-tool-btn" aria-label="Toggle comment mode">
              <ui-toggle-icon>${icons.commentAdd()}</ui-toggle-icon>
            </button>
          </ui-toggle>
        </ui-tooltip-trigger>

        <ui-tooltip-trigger for="${tipId}" payload="Show or hide comment pins (H)">
          <ui-toggle data-lt="visibility-toggle" default-pressed>
            <button type="button" class="lt-tool-btn" data-kind="visibility" aria-label="Show comment pins">
              <ui-toggle-icon data-lt="eye-icon">${icons.eye()}</ui-toggle-icon>
            </button>
          </ui-toggle>
        </ui-tooltip-trigger>

        <ui-tooltip-trigger for="${tipId}" payload="Copy comments as Markdown">
          <ui-toolbar-button>
            <button type="button" class="lt-tool-btn" data-lt="copy-btn" aria-label="Copy review comments">
              ${icons.copy()}
            </button>
          </ui-toolbar-button>
        </ui-tooltip-trigger>

        <ui-tooltip-trigger data-lt="save-tip" for="${tipId}" payload="${escapeHtml(defaultSaveTooltip)}">
          <ui-toolbar-button>
            <button type="button" class="lt-tool-btn" data-lt="save-btn" aria-label="Save and file permissions">
              ${canWriteFiles ? icons.save() : icons.download()}
              <span class="lt-linked-dot" hidden></span>
              <span class="lt-dirty-dot" hidden></span>
            </button>
          </ui-toolbar-button>
        </ui-tooltip-trigger>

        <ui-tooltip-trigger for="${tipId}" payload="Clear all comments">
          <ui-toolbar-button data-lt="clear-toolbar-btn">
            <button type="button" class="lt-tool-btn" data-lt="clear-btn" aria-label="Clear all review comments">
              ${icons.toolbarTrash()}
            </button>
          </ui-toolbar-button>
        </ui-tooltip-trigger>

        <ui-toolbar-separator class="lt-sep"></ui-toolbar-separator>

        <ui-tooltip-trigger for="${tipId}" payload="Collapse to bubble">
          <ui-toolbar-button>
            <button type="button" class="lt-tool-btn" data-lt="collapse-btn" aria-label="Collapse toolbar to bubble">
              ${icons.collapse()}
            </button>
          </ui-toolbar-button>
        </ui-tooltip-trigger>

        <ui-tooltip-trigger for="${tipId}" payload="Hide toolbar completely (${modKey}.)">
          <ui-toolbar-button>
            <button type="button" class="lt-tool-btn" data-lt="hide-btn" aria-label="Hide toolbar completely">
              ${icons.toolbarClose()}
            </button>
          </ui-toolbar-button>
        </ui-tooltip-trigger>
      </ui-toolbar>
    </div>

    <ui-tooltip id="${tipId}" delay="350" aria-label="Review toolbar hint">
      <ui-tooltip-content class="lt-tooltip" side="top" side-offset="8"></ui-tooltip-content>
    </ui-tooltip>

    <ui-popover id="${popoverId}" modal="false">
      <ui-popover-content class="lt-popover" keep-mounted side="right" align="start" side-offset="12" collision-padding="12">
        <div class="lt-pop-head">
          <span class="lt-pop-dot" data-lt="pop-dot"></span>
          <div class="lt-pop-title-wrap">
            <ui-popover-title class="lt-pop-title">#1</ui-popover-title>
            <ui-popover-description class="lt-pop-desc" hidden></ui-popover-description>
          </div>
          <div class="lt-pop-actions">
            <span class="lt-pop-actions" data-lt="thread-actions" hidden>
              <ui-button data-lt="resolve-btn">
                <button type="button" class="lt-icon-btn" title="Resolve thread" aria-label="Resolve comment thread">
                  <span data-lt="resolve-icon">${icons.check()}</span>
                </button>
              </ui-button>
              <ui-button data-lt="delete-btn">
                <button type="button" class="lt-icon-btn" data-variant="danger" title="Delete thread" data-agent-confirm="Deletes this review comment thread" aria-label="Delete comment thread">
                  ${icons.trash()}
                </button>
              </ui-button>
            </span>
            <ui-popover-close>
              <button type="button" class="lt-icon-btn" aria-label="Close comment dialog">
                ${icons.close()}
              </button>
            </ui-popover-close>
          </div>
        </div>

        <div class="lt-messages" data-lt="messages" hidden></div>

        <form class="lt-form" data-lt="form">
          <ui-field class="lt-field" name="comment">
            <ui-field-label class="lt-sr-only" data-lt="field-label">Comment</ui-field-label>
            <ui-textarea auto-resize submit-shortcut="mod+enter" data-lt="textarea">
              <textarea class="lt-textarea" required placeholder="${escapeHtml(placeholder)}"></textarea>
            </ui-textarea>
          </ui-field>

          <div class="lt-form-foot">
            <div class="lt-form-meta">
              <span class="lt-status-pill" data-lt="pop-status" hidden></span>
              <span class="lt-kbd-hint" data-lt="kbd-hint">${modKey}↵</span>
            </div>
            <ui-button data-lt="submit-btn">
              <button type="submit" class="lt-submit-btn">
                ${icons.send()}
                <span data-lt="submit-label">Post</span>
              </button>
            </ui-button>
          </div>
        </form>
      </ui-popover-content>
    </ui-popover>

    <ui-popover id="${savePopoverId}" modal="false">
      <ui-popover-content class="lt-popover" keep-mounted side="top" align="end" side-offset="10" collision-padding="12">
        <div class="lt-pop-head">
          <span class="lt-pop-dot" data-lt="perm-dot"></span>
          <div class="lt-pop-title-wrap">
            <ui-popover-title class="lt-pop-title">File access</ui-popover-title>
          </div>
          <span class="lt-perm-badge" data-lt="perm-badge">Not granted</span>
          <ui-popover-close>
            <button type="button" class="lt-icon-btn" aria-label="Close file access dialog">
              ${icons.close()}
            </button>
          </ui-popover-close>
        </div>

        <div class="lt-perm-body">
          <p class="lt-perm-copy" data-lt="perm-copy"></p>

          <div class="lt-perm-path-row" data-lt="perm-path-row" hidden>
            <span class="lt-perm-path" data-lt="perm-path"></span>
            <button type="button" class="lt-icon-btn" data-lt="perm-copy-path" title="Copy file path" aria-label="Copy file path">
              ${icons.copySmall()}
            </button>
          </div>

          <button type="button" class="lt-perm-primary" data-lt="perm-primary"></button>
          <p class="lt-perm-hint" data-lt="perm-hint" hidden></p>

          <div class="lt-perm-links">
            <button type="button" class="lt-perm-link-btn" data-lt="perm-secondary" hidden></button>
            <button type="button" class="lt-perm-link-btn" data-lt="perm-download">
              ${icons.downloadSmall()}
              <span>Download copy</span>
            </button>
          </div>
        </div>
      </ui-popover-content>
    </ui-popover>

    <ui-alert-dialog data-lt="clear-dialog">
      <ui-alert-dialog-backdrop class="lt-backdrop" hidden></ui-alert-dialog-backdrop>
      <ui-alert-dialog-content class="lt-alert" hidden>
        <div>
          <ui-alert-dialog-title class="lt-alert-title">Clear all review comments?</ui-alert-dialog-title>
          <ui-alert-dialog-description class="lt-alert-desc">
            Removes every comment pin from this page. Save the file afterward to write the change to disk.
          </ui-alert-dialog-description>
        </div>
        <div class="lt-alert-foot">
          <ui-alert-dialog-close>
            <button type="button" class="lt-btn">Cancel</button>
          </ui-alert-dialog-close>
          <ui-alert-dialog-close value="confirm">
            <button type="button" class="lt-btn" data-variant="danger" data-agent-confirm="Removes every review comment thread from this page">Clear all comments</button>
          </ui-alert-dialog-close>
        </div>
      </ui-alert-dialog-content>
    </ui-alert-dialog>

    <ui-toast-region class="lt-toasts" side="bottom" align="end" aria-label="Review notifications">
      <template>
        <ui-toast class="lt-toast">
          <div>
            <ui-toast-title class="lt-toast-title"></ui-toast-title>
            <ui-toast-description class="lt-toast-desc"></ui-toast-description>
          </div>
        </ui-toast>
      </template>
    </ui-toast-region>
  `
  root.appendChild(container)
  document.body.appendChild(host)

  const captureEl = container.querySelector<HTMLElement>(".lt-capture")!
  const highlightEl = container.querySelector<HTMLElement>(".lt-highlight")!
  const highlightTagEl = container.querySelector<HTMLElement>(".lt-highlight-tag")!
  const marqueeEl = container.querySelector<HTMLElement>(".lt-marquee")!
  const cursorEl = container.querySelector<HTMLElement>(".lt-cursor")!
  const cursorBubbleEl = container.querySelector<HTMLElement>(".lt-cursor-bubble")!
  const cursorHintEl = container.querySelector<HTMLElement>(".lt-cursor-hint")!
  const pinsEl = container.querySelector<HTMLElement>(".lt-pins")!
  const dockEl = container.querySelector<HTMLElement>(".lt-dock")!

  const bubbleWrap = container.querySelector<HTMLElement>(".lt-bubble-wrap")!
  const bubbleUiBtn = container.querySelector<UiButtonElement>('[data-lt="bubble"]')!
  const bubbleBtn = bubbleUiBtn.querySelector<HTMLButtonElement>("button")!
  const bubbleBadge = container.querySelector<HTMLElement>(".lt-bubble-badge")!
  const toolbarEl = container.querySelector<HTMLElement>(".lt-toolbar")!
  const commentToggle = container.querySelector<UiToggleElement>('[data-lt="comment-toggle"]')!
  const commentToggleBtn = commentToggle.querySelector<HTMLButtonElement>("button")!
  const visibilityToggle = container.querySelector<UiToggleElement>('[data-lt="visibility-toggle"]')!
  const eyeIconWrap = container.querySelector<HTMLElement>('[data-lt="eye-icon"]')!
  const copyBtn = container.querySelector<HTMLButtonElement>('[data-lt="copy-btn"]')!
  const saveTipTrigger = container.querySelector<HTMLElement>('[data-lt="save-tip"]')!
  const saveBtn = container.querySelector<HTMLButtonElement>('[data-lt="save-btn"]')!
  const linkedDot = container.querySelector<HTMLElement>(".lt-linked-dot")!
  const dirtyDot = container.querySelector<HTMLElement>(".lt-dirty-dot")!
  const clearToolbarBtn = container.querySelector<HTMLElement>('[data-lt="clear-toolbar-btn"]')!
  const clearBtn = container.querySelector<HTMLButtonElement>('[data-lt="clear-btn"]')!
  const collapseBtn = container.querySelector<HTMLButtonElement>('[data-lt="collapse-btn"]')!
  const hideBtn = container.querySelector<HTMLButtonElement>('[data-lt="hide-btn"]')!

  const tooltip = container.querySelector<UiTooltipElement<string>>("ui-tooltip")!
  const tooltipContent = container.querySelector<HTMLElement>("ui-tooltip-content")!
  const popover = container.querySelector<UiPopoverElement>(`#${popoverId}`)!
  const savePopover = container.querySelector<UiPopoverElement>(`#${savePopoverId}`)!
  const permDot = container.querySelector<HTMLElement>('[data-lt="perm-dot"]')!
  const permBadge = container.querySelector<HTMLElement>('[data-lt="perm-badge"]')!
  const permCopy = container.querySelector<HTMLElement>('[data-lt="perm-copy"]')!
  const permPathRow = container.querySelector<HTMLElement>('[data-lt="perm-path-row"]')!
  const permPathEl = container.querySelector<HTMLElement>('[data-lt="perm-path"]')!
  const permCopyPathBtn = container.querySelector<HTMLButtonElement>('[data-lt="perm-copy-path"]')!
  const permPrimaryBtn = container.querySelector<HTMLButtonElement>('[data-lt="perm-primary"]')!
  const permHint = container.querySelector<HTMLElement>('[data-lt="perm-hint"]')!
  const permSecondaryBtn = container.querySelector<HTMLButtonElement>('[data-lt="perm-secondary"]')!
  const permDownloadBtn = container.querySelector<HTMLButtonElement>('[data-lt="perm-download"]')!
  const popDot = container.querySelector<HTMLElement>('[data-lt="pop-dot"]')!
  const popTitle = container.querySelector<HTMLElement>("ui-popover-title")!
  const popDesc = container.querySelector<HTMLElement>("ui-popover-description")!
  const popStatus = container.querySelector<HTMLElement>('[data-lt="pop-status"]')!
  const messagesEl = container.querySelector<HTMLElement>('[data-lt="messages"]')!
  const formEl = container.querySelector<HTMLFormElement>('[data-lt="form"]')!
  const fieldLabel = container.querySelector<HTMLElement>('[data-lt="field-label"]')!
  const uiTextarea = container.querySelector<UiTextareaElement>('[data-lt="textarea"]')!
  const nativeTextarea = uiTextarea.querySelector<HTMLTextAreaElement>("textarea")!
  const threadActionsEl = container.querySelector<HTMLElement>('[data-lt="thread-actions"]')!
  const resolveBtn = container.querySelector<UiButtonElement>('[data-lt="resolve-btn"]')!
  const resolveIconEl = container.querySelector<HTMLElement>('[data-lt="resolve-icon"]')!
  const deleteBtn = container.querySelector<UiButtonElement>('[data-lt="delete-btn"]')!
  const submitLabel = container.querySelector<HTMLElement>('[data-lt="submit-label"]')!
  const clearDialog = container.querySelector<UiAlertDialogElement>('[data-lt="clear-dialog"]')!
  const toastRegion = container.querySelector<UiToastRegionElement>("ui-toast-region")!
  toastRegion.toaster = toaster

  tooltip.addEventListener("payloadchange", (event) => {
    tooltipContent.textContent = event.detail.value ?? ""
  })

  let expanded = Boolean(options.defaultExpanded)
  let hidden = false
  let commenting = false
  let pinsVisible = true
  let activeThreadId: string | null = null
  let draftTarget: DraftTarget | null = null
  let draftPinEl: HTMLButtonElement | null = null
  let draftAreaEl: HTMLDivElement | null = null
  let linkedHandle: FileSystemFileHandleLike | null = null
  let linkedDirHandle: FileSystemDirectoryHandleLike | null = null
  let hasUnsavedChanges = false
  let suppressBubbleClick = false
  let suppressToggleClick = false

  const pinElements = new Map<string, HTMLButtonElement>()
  const areaElements = new Map<string, HTMLDivElement>()

  function syncToolbarVisibility() {
    dockEl.hidden = hidden
    bubbleWrap.hidden = expanded
    toolbarEl.hidden = !expanded
    const openCount = store.threads.filter((t) => t.status !== "resolved").length
    bubbleBadge.textContent = String(openCount)
    bubbleBadge.hidden = openCount === 0
    linkedDot.hidden = !linkedHandle
    dirtyDot.hidden = Boolean(linkedHandle) || (!canWriteFiles && !hasUnsavedChanges)
    clearToolbarBtn.toggleAttribute("disabled", store.threads.length === 0)
    if (linkedHandle && linkedDirHandle) {
      saveTipTrigger.setAttribute(
        "payload",
        `Auto-saving to ${linkedDirHandle.name}/${linkedHandle.name} (${modKey}S)`
      )
    } else if (linkedHandle) {
      saveTipTrigger.setAttribute(
        "payload",
        `Auto-saving to ${linkedHandle.name} (${modKey}S)`
      )
    } else {
      saveTipTrigger.setAttribute("payload", defaultSaveTooltip)
    }
  }

  // Silently re-attach a previously approved prototype folder across pages on the same origin.
  async function tryRestoreSavedDirectory() {
    if (!supportsDirectoryAccess(window)) {
      return
    }
    const savedDir = await loadSavedDirectoryHandle()
    if (!savedDir) {
      return
    }
    try {
      const perm = savedDir.queryPermission
        ? await savedDir.queryPermission({ mode: "readwrite" })
        : "granted"
      if (perm !== "granted") {
        return
      }
      const fileHandle = await resolveFileHandleInDirectory(
        savedDir,
        window.location.pathname
      )
      if (fileHandle) {
        linkedDirHandle = savedDir
        linkedHandle = fileHandle
        syncToolbarVisibility()
      }
    } catch {
      // Ignore stale handles on boot; user can re-link on Save.
    }
  }

  void tryRestoreSavedDirectory()

  function updateCursorBadge(num: number, mode: "element" | "area" | "free", hint: string) {
    cursorBubbleEl.textContent = String(num)
    cursorEl.dataset.mode = mode
    if (hint) {
      cursorHintEl.textContent = hint
      cursorHintEl.hidden = false
    } else {
      cursorHintEl.hidden = true
    }
  }

  function moveCursor(clientX: number, clientY: number) {
    cursorEl.style.transform = `translate3d(${clientX}px, ${clientY}px, 0)`
  }

  function showHighlightForElement(el: HTMLElement | null) {
    if (!el) {
      highlightEl.hidden = true
      return
    }
    const box = el.getBoundingClientRect()
    if (box.width === 0 && box.height === 0) {
      highlightEl.hidden = true
      return
    }
    highlightEl.hidden = false
    highlightEl.style.transform = `translate3d(${box.left}px, ${box.top}px, 0)`
    highlightEl.style.width = `${box.width}px`
    highlightEl.style.height = `${box.height}px`
    highlightEl.toggleAttribute("data-tag-inside", box.top < 32)
    highlightTagEl.textContent = describeElementTag(el)
  }

  function hideOverlays() {
    highlightEl.hidden = true
    marqueeEl.hidden = true
    cursorEl.hidden = true
  }

  function clearDraftVisuals() {
    if (draftPinEl) {
      draftPinEl.remove()
      draftPinEl = null
    }
    if (draftAreaEl) {
      draftAreaEl.remove()
      draftAreaEl = null
    }
    draftTarget = null
  }

  function setCommenting(next: boolean) {
    if (next && hidden) {
      return
    }
    commenting = next
    commentToggle.pressed = next
    captureEl.hidden = !next
    document.documentElement.toggleAttribute(COMMENTING_ATTR, next)
    if (!next) {
      hideOverlays()
    } else {
      if (!pinsVisible) {
        setPinsVisible(true)
      }
      updateCursorBadge(store.nextNumber, "element", "")
    }
  }

  function setPinsVisible(next: boolean) {
    pinsVisible = next
    visibilityToggle.pressed = next
    pinsEl.hidden = hidden || !next
    eyeIconWrap.innerHTML = next ? icons.eye() : icons.eyeOff()
    if (!next && popover.open) {
      popover.api.close()
    }
  }

  function setHidden(next: boolean, opts?: { notify?: boolean }) {
    if (hidden === next) {
      return
    }
    hidden = next
    if (next) {
      setCommenting(false)
      clearDraftVisuals()
      if (popover.open) {
        popover.api.close()
      }
      if (savePopover.open) {
        savePopover.api.close()
      }
      if (clearDialog.open) {
        clearDialog.api.close()
      }
      dockEl.hidden = true
      pinsEl.hidden = true
      container.dataset.hidden = "true"
      if (opts?.notify !== false) {
        toaster.info("Toolbar hidden", {
          description: `Press ${modKey}. to show again`,
        })
      }
    } else {
      delete container.dataset.hidden
      dockEl.hidden = false
      pinsEl.hidden = !pinsVisible
      positionAllPins()
    }
  }

  function persistStore(autoWrite = true) {
    store.updatedAt = new Date().toISOString()
    writeEmbeddedStoreToDom(document, store)
    hasUnsavedChanges = true
    syncToolbarVisibility()
    if (autoWrite && linkedHandle) {
      void writeStoreToFileHandle(linkedHandle, store)
        .then(() => {
          hasUnsavedChanges = false
          syncToolbarVisibility()
        })
        .catch(() => {
          toastError("Could not auto-save to linked file. Click Save to retry.")
        })
    }
  }

  function toastError(title: string) {
    toaster.error(title)
  }

  function createDraftAtPoint(
    clientX: number,
    clientY: number,
    forceFree: boolean
  ): DraftTarget {
    const scrollX = window.scrollX || 0
    const scrollY = window.scrollY || 0
    const target = forceFree
      ? null
      : elementFromViewportPoint(document, clientX, clientY)

    if (target) {
      const box = target.getBoundingClientRect()
      const ox = box.width > 0 ? Math.min(1, Math.max(0, (clientX - box.left) / box.width)) : 0.5
      const oy = box.height > 0 ? Math.min(1, Math.max(0, (clientY - box.top) / box.height)) : 0.5
      return {
        kind: "element",
        selector: buildSelector(target, document),
        anchorId: target.getAttribute(ANCHOR_ATTR),
        tag: describeElementTag(target),
        quote: extractElementQuote(target),
        offset: { x: Number(ox.toFixed(3)), y: Number(oy.toFixed(3)) },
        page: { x: Math.round(clientX + scrollX), y: Math.round(clientY + scrollY) },
        rect: null,
      }
    }

    return {
      kind: "point",
      selector: null,
      anchorId: null,
      tag: "screen",
      quote: null,
      offset: null,
      page: { x: Math.round(clientX + scrollX), y: Math.round(clientY + scrollY) },
      rect: null,
    }
  }

  function createDraftArea(x1: number, y1: number, x2: number, y2: number): DraftTarget {
    const scrollX = window.scrollX || 0
    const scrollY = window.scrollY || 0
    const left = Math.min(x1, x2)
    const top = Math.min(y1, y2)
    const width = Math.abs(x2 - x1)
    const height = Math.abs(y2 - y1)
    return {
      kind: "area",
      selector: null,
      anchorId: null,
      tag: `area ${Math.round(width)}×${Math.round(height)}`,
      quote: null,
      offset: null,
      page: { x: Math.round(left + width + scrollX), y: Math.round(top + scrollY) },
      rect: {
        x: Math.round(left + scrollX),
        y: Math.round(top + scrollY),
        width: Math.round(width),
        height: Math.round(height),
      },
    }
  }

  function openDraftComposer(draft: DraftTarget) {
    clearDraftVisuals()
    activeThreadId = null
    draftTarget = draft

    const scrollX = window.scrollX || 0
    const scrollY = window.scrollY || 0
    const pinX = draft.page.x - scrollX
    const pinY = draft.page.y - scrollY

    if (draft.kind === "area" && draft.rect) {
      const box = document.createElement("div")
      box.className = "lt-area-box"
      box.style.left = `${draft.rect.x - scrollX}px`
      box.style.top = `${draft.rect.y - scrollY}px`
      box.style.width = `${draft.rect.width}px`
      box.style.height = `${draft.rect.height}px`
      pinsEl.appendChild(box)
      draftAreaEl = box
    }

    const pin = document.createElement("button")
    pin.type = "button"
    pin.className = "lt-pin"
    pin.dataset.kind = draft.kind
    pin.dataset.active = ""
    pin.textContent = String(store.nextNumber)
    pin.setAttribute("aria-label", `New comment #${store.nextNumber}`)
    pin.style.left = `${pinX}px`
    pin.style.top = `${pinY}px`
    pinsEl.appendChild(pin)
    draftPinEl = pin

    renderPopoverForDraft(draft, store.nextNumber)
    void popover.api.open({ anchor: pin })
    requestAnimationFrame(() => nativeTextarea.focus())
  }

  function renderPopoverForDraft(draft: DraftTarget, num: number) {
    popDot.dataset.kind = draft.kind
    popDot.dataset.status = "open"
    popTitle.textContent = `#${num} · ${draft.tag}`
    if (draft.quote) {
      popDesc.textContent = `“${draft.quote}”`
      popDesc.hidden = false
    } else {
      popDesc.textContent = ""
      popDesc.hidden = true
    }
    popStatus.hidden = true
    messagesEl.hidden = true
    messagesEl.innerHTML = ""
    threadActionsEl.hidden = true
    fieldLabel.textContent = "Comment"
    nativeTextarea.placeholder = placeholder
    uiTextarea.value = ""
    submitLabel.textContent = "Post"
  }

  function renderPopoverForThread(thread: ReviewThread) {
    popDot.dataset.kind = thread.kind
    popDot.dataset.status = thread.status
    popTitle.textContent = `#${thread.number} · ${thread.tag}`
    const subtitle = thread.quote ? `“${thread.quote}”` : ""
    popDesc.textContent = subtitle
    popDesc.hidden = !subtitle

    if (thread.status === "needs-check" || thread.status === "resolved") {
      popStatus.textContent = statusLabel(thread.status)
      popStatus.dataset.status = thread.status
      popStatus.hidden = false
    } else {
      popStatus.hidden = true
    }

    messagesEl.hidden = thread.messages.length === 0
    messagesEl.innerHTML = thread.messages
      .map(
        (msg) => `
        <div class="lt-msg" data-author="${escapeHtml(msg.author.toLowerCase())}" data-role="${msg.author.toLowerCase() === author.toLowerCase() ? "reviewer" : "reply"}">
          <div class="lt-msg-meta">
            <span class="lt-msg-author">${escapeHtml(msg.author)}</span>
            <span class="lt-msg-time">${escapeHtml(formatTime(msg.at))}</span>
          </div>
          <p class="lt-msg-text">${escapeHtml(msg.text)}</p>
        </div>
      `
      )
      .join("")

    threadActionsEl.hidden = false
    const isResolved = thread.status === "resolved"
    const resolveNativeBtn = resolveBtn.querySelector("button")!
    resolveIconEl.innerHTML = isResolved ? icons.reopen() : icons.check()
    resolveNativeBtn.dataset.resolved = String(isResolved)
    resolveNativeBtn.title = isResolved ? "Reopen thread" : "Resolve thread"
    resolveNativeBtn.setAttribute(
      "aria-label",
      isResolved
        ? `Reopen comment #${thread.number}`
        : `Resolve comment #${thread.number}`
    )

    fieldLabel.textContent = "Reply"
    nativeTextarea.placeholder = "Reply…"
    uiTextarea.value = ""
    submitLabel.textContent = "Reply"
  }

  function openThreadPopover(threadId: string) {
    const thread = store.threads.find((t) => t.id === threadId)
    if (!thread) {
      return
    }
    if (hidden) {
      setHidden(false)
    }
    clearDraftVisuals()
    activeThreadId = thread.id
    renderPins()
    renderPopoverForThread(thread)
    const pin = pinElements.get(thread.id)
    if (pin) {
      void popover.api.open({ anchor: pin })
    } else {
      void popover.api.open({ anchor: { x: thread.page.x, y: thread.page.y } })
    }
    requestAnimationFrame(() => nativeTextarea.focus())
  }

  function positionAllPins() {
    for (const thread of store.threads) {
      const pos = resolveThreadViewportPosition(document, window, thread)
      const pin = pinElements.get(thread.id)
      if (pin) {
        pin.style.left = `${pos.pinX}px`
        pin.style.top = `${pos.pinY}px`
      }
      const area = areaElements.get(thread.id)
      if (area && pos.rect) {
        area.style.left = `${pos.rect.x}px`
        area.style.top = `${pos.rect.y}px`
        area.style.width = `${pos.rect.width}px`
        area.style.height = `${pos.rect.height}px`
      }
    }
  }

  function attachPinDrag(pin: HTMLButtonElement, thread: ReviewThread) {
    pin.addEventListener("pointerdown", (startEvent) => {
      if (startEvent.button !== 0 || thread.kind === "area") {
        return
      }
      const startX = startEvent.clientX
      const startY = startEvent.clientY
      let dragging = false
      let latestX = startX
      let latestY = startY
      let latestAlt = startEvent.altKey

      pin.setPointerCapture?.(startEvent.pointerId)

      const onMove = (moveEvent: PointerEvent) => {
        latestX = moveEvent.clientX
        latestY = moveEvent.clientY
        latestAlt = moveEvent.altKey
        const dist = Math.hypot(latestX - startX, latestY - startY)
        if (!dragging && dist >= 6) {
          dragging = true
          if (popover.open) {
            popover.api.close()
          }
        }
        if (dragging) {
          pin.style.left = `${latestX}px`
          pin.style.top = `${latestY}px`
          const hovered = latestAlt
            ? null
            : elementFromViewportPoint(document, latestX, latestY)
          showHighlightForElement(hovered)
        }
      }

      const onUp = () => {
        pin.removeEventListener("pointermove", onMove)
        pin.removeEventListener("pointerup", onUp)
        pin.removeEventListener("pointercancel", onUp)
        highlightEl.hidden = true

        if (dragging) {
          const updated = createDraftAtPoint(latestX, latestY, latestAlt)
          thread.kind = updated.kind
          thread.selector = updated.selector
          thread.anchorId = updated.anchorId
          thread.tag = updated.tag
          thread.quote = updated.quote
          thread.offset = updated.offset
          thread.page = updated.page
          persistStore()
          positionAllPins()
          toaster.info(`Moved comment #${thread.number}`)
        } else {
          openThreadPopover(thread.id)
        }
      }

      pin.addEventListener("pointermove", onMove)
      pin.addEventListener("pointerup", onUp)
      pin.addEventListener("pointercancel", onUp)
    })

    pin.addEventListener("click", (event) => {
      // Keyboard activation (detail === 0) opens the thread; mouse clicks run via pointerup.
      if (event.detail === 0 || thread.kind === "area") {
        openThreadPopover(thread.id)
      }
    })
  }

  function renderPins() {
    for (const el of pinElements.values()) el.remove()
    for (const el of areaElements.values()) el.remove()
    pinElements.clear()
    areaElements.clear()

    for (const thread of store.threads) {
      if (thread.kind === "area" && thread.rect) {
        const box = document.createElement("div")
        box.className = "lt-area-box"
        box.dataset.status = thread.status
        pinsEl.appendChild(box)
        areaElements.set(thread.id, box)
      }

      const pin = document.createElement("button")
      pin.type = "button"
      pin.className = "lt-pin"
      pin.dataset.threadId = thread.id
      pin.dataset.kind = thread.kind
      pin.dataset.status = thread.status
      pin.toggleAttribute("data-active", activeThreadId === thread.id)
      pin.textContent = String(thread.number)
      pin.setAttribute(
        "aria-label",
        `Open comment #${thread.number} (${statusLabel(thread.status)}): ${thread.tag}`
      )
      attachPinDrag(pin, thread)
      pinsEl.appendChild(pin)
      pinElements.set(thread.id, pin)
    }

    positionAllPins()
    syncToolbarVisibility()
  }

  // Drag-from-bubble or drag-from-comment-button to place a pin directly on the page.
  function bindDragToPlace(
    triggerBtn: HTMLButtonElement,
    onShortClick: () => void,
    setSuppressed: (flag: boolean) => void
  ) {
    triggerBtn.addEventListener("pointerdown", (startEvent) => {
      if (startEvent.button !== 0) {
        return
      }
      const startX = startEvent.clientX
      const startY = startEvent.clientY
      let dragging = false
      let lastX = startX
      let lastY = startY
      let lastAlt = startEvent.altKey

      triggerBtn.setPointerCapture?.(startEvent.pointerId)

      const onMove = (moveEvent: PointerEvent) => {
        lastX = moveEvent.clientX
        lastY = moveEvent.clientY
        lastAlt = moveEvent.altKey
        if (!dragging && Math.hypot(lastX - startX, lastY - startY) >= 8) {
          dragging = true
          setSuppressed(true)
          if (!pinsVisible) {
            setPinsVisible(true)
          }
          cursorEl.hidden = false
        }
        if (dragging) {
          moveCursor(lastX, lastY)
          const hovered = lastAlt
            ? null
            : elementFromViewportPoint(document, lastX, lastY)
          showHighlightForElement(hovered)
          updateCursorBadge(
            store.nextNumber,
            hovered ? "element" : "free",
            hovered ? "" : "Free pin"
          )
        }
      }

      const onUp = () => {
        triggerBtn.removeEventListener("pointermove", onMove)
        triggerBtn.removeEventListener("pointerup", onUp)
        triggerBtn.removeEventListener("pointercancel", onUp)
        if (dragging) {
          hideOverlays()
          if (!expanded) {
            expanded = true
            syncToolbarVisibility()
          }
          const draft = createDraftAtPoint(lastX, lastY, lastAlt)
          openDraftComposer(draft)
          setTimeout(() => setSuppressed(false), 0)
        } else {
          onShortClick()
        }
      }

      triggerBtn.addEventListener("pointermove", onMove)
      triggerBtn.addEventListener("pointerup", onUp)
      triggerBtn.addEventListener("pointercancel", onUp)
    })
  }

  bindDragToPlace(
    bubbleBtn,
    () => {
      expanded = true
      syncToolbarVisibility()
    },
    (flag) => {
      suppressBubbleClick = flag
    }
  )

  bubbleUiBtn.addEventListener("action", () => {
    if (suppressBubbleClick) {
      return
    }
    expanded = true
    syncToolbarVisibility()
  })

  bindDragToPlace(
    commentToggleBtn,
    () => {},
    (flag) => {
      suppressToggleClick = flag
    }
  )

  commentToggle.addEventListener("pressedchange", (event) => {
    if (suppressToggleClick) {
      event.preventDefault()
      return
    }
    setCommenting(event.detail.value === true)
  })

  visibilityToggle.addEventListener("pressedchange", (event) => {
    setPinsVisible(event.detail.value === true)
  })

  collapseBtn.addEventListener("click", () => {
    setCommenting(false)
    if (popover.open) {
      popover.api.close()
    }
    if (savePopover.open) {
      savePopover.api.close()
    }
    expanded = false
    syncToolbarVisibility()
  })

  hideBtn.addEventListener("click", () => {
    setHidden(true)
  })

  // Capture layer pointer handling for Figma-bubble comment cursor + click or area-drag.
  let areaDragStart: { x: number; y: number } | null = null

  captureEl.addEventListener("pointermove", (event) => {
    cursorEl.hidden = false
    moveCursor(event.clientX, event.clientY)

    if (areaDragStart) {
      const dist = Math.hypot(
        event.clientX - areaDragStart.x,
        event.clientY - areaDragStart.y
      )
      if (dist >= 16) {
        highlightEl.hidden = true
        marqueeEl.hidden = false
        const left = Math.min(areaDragStart.x, event.clientX)
        const top = Math.min(areaDragStart.y, event.clientY)
        const width = Math.abs(event.clientX - areaDragStart.x)
        const height = Math.abs(event.clientY - areaDragStart.y)
        marqueeEl.style.transform = `translate3d(${left}px, ${top}px, 0)`
        marqueeEl.style.width = `${width}px`
        marqueeEl.style.height = `${height}px`
        updateCursorBadge(
          store.nextNumber,
          "area",
          `${Math.round(width)}×${Math.round(height)}`
        )
        return
      }
    }

    const hovered = event.altKey
      ? null
      : elementFromViewportPoint(document, event.clientX, event.clientY)
    showHighlightForElement(hovered)
    updateCursorBadge(
      store.nextNumber,
      hovered ? "element" : "free",
      hovered ? "" : "Free pin"
    )
  })

  captureEl.addEventListener("pointerleave", () => {
    if (!areaDragStart) {
      hideOverlays()
    }
  })

  captureEl.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) {
      return
    }
    event.preventDefault()
    areaDragStart = { x: event.clientX, y: event.clientY }
    captureEl.setPointerCapture?.(event.pointerId)
  })

  captureEl.addEventListener("pointerup", (event) => {
    if (!areaDragStart) {
      return
    }
    const start = areaDragStart
    areaDragStart = null
    marqueeEl.hidden = true

    const dist = Math.hypot(event.clientX - start.x, event.clientY - start.y)
    const draft =
      dist >= 18
        ? createDraftArea(start.x, start.y, event.clientX, event.clientY)
        : createDraftAtPoint(event.clientX, event.clientY, event.altKey)

    setCommenting(false)
    openDraftComposer(draft)
  })

  formEl.addEventListener("submit", (event) => {
    event.preventDefault()
    const text = nativeTextarea.value.trim()
    if (!text) {
      nativeTextarea.focus()
      return
    }
    const now = new Date().toISOString()

    if (draftTarget) {
      const num = store.nextNumber
      store.nextNumber += 1
      const thread: ReviewThread = {
        id: `t_${num}`,
        number: num,
        kind: draftTarget.kind,
        status: "open",
        selector: draftTarget.selector,
        anchorId: draftTarget.anchorId,
        tag: draftTarget.tag,
        quote: draftTarget.quote,
        offset: draftTarget.offset,
        page: draftTarget.page,
        rect: draftTarget.rect,
        messages: [{ author, at: now, text }],
      }
      store.threads.push(thread)
      clearDraftVisuals()
      activeThreadId = thread.id
      persistStore()
      renderPins()
      renderPopoverForThread(thread)
      if (!linkedHandle && canWriteFiles) {
        toaster.success(`Added comment #${thread.number}`, {
          description: `Click Save (${modKey}S) to grant write access`,
        })
      } else {
        toaster.success(`Added comment #${thread.number}`)
      }
      return
    }

    if (activeThreadId) {
      const thread = store.threads.find((t) => t.id === activeThreadId)
      if (!thread) {
        return
      }
      thread.messages.push({ author, at: now, text })
      if (thread.status === "resolved") {
        thread.status = "open"
      }
      persistStore()
      renderPins()
      renderPopoverForThread(thread)
      toaster.success(`Replied on #${thread.number}`)
    }
  })

  resolveBtn.addEventListener("action", () => {
    if (!activeThreadId) return
    const thread = store.threads.find((t) => t.id === activeThreadId)
    if (!thread) return
    thread.status = thread.status === "resolved" ? "open" : "resolved"
    persistStore()
    renderPins()
    renderPopoverForThread(thread)
    toaster.info(
      thread.status === "resolved"
        ? `Resolved #${thread.number}`
        : `Reopened #${thread.number}`
    )
  })

  deleteBtn.addEventListener("action", () => {
    if (!activeThreadId) return
    const idx = store.threads.findIndex((t) => t.id === activeThreadId)
    if (idx === -1) return
    const [removed] = store.threads.splice(idx, 1)
    activeThreadId = null
    popover.api.close()
    persistStore()
    renderPins()
    toaster.info(`Deleted comment #${removed.number}`)
  })

  popover.addEventListener("openchange", (event) => {
    if (!event.detail.value) {
      clearDraftVisuals()
      activeThreadId = null
      for (const pin of pinElements.values()) {
        pin.removeAttribute("data-active")
      }
    }
  })

  copyBtn.addEventListener("click", async () => {
    const markdown = formatMarkdownExport(
      store,
      document.title,
      getSuggestedFilename(window)
    )
    try {
      await navigator.clipboard.writeText(markdown)
      toaster.success("Copied comments as Markdown", {
        description: `${store.threads.length} thread${store.threads.length === 1 ? "" : "s"}`,
      })
    } catch {
      toaster.info("Clipboard unavailable — download HTML instead")
    }
  })

  function copyTextNonBlocking(text: string) {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).catch(() => {})
    }
  }

  function downloadSnapshot() {
    writeEmbeddedStoreToDom(document, store)
    const filename = getSuggestedFilename(window)
    const snapshot = buildCleanDocumentSnapshot(document, store, HOST_TAG)
    triggerHtmlDownload(document, filename, snapshot)
    hasUnsavedChanges = false
    syncToolbarVisibility()
    if (savePopover.open) {
      savePopover.api.close()
    }
    toaster.success(`Downloaded ${filename}`, {
      description: "Comments embedded in the HTML file",
    })
  }

  async function refreshPermissionState(): Promise<"granted" | "needs-permission" | "download"> {
    if (!canWriteFiles) {
      return "download"
    }
    if (linkedHandle) {
      try {
        const perm = linkedHandle.queryPermission
          ? await linkedHandle.queryPermission({ mode: "readwrite" })
          : "granted"
        if (perm === "granted") {
          return "granted"
        }
      } catch {
        // Handle became invalid; fall through to needs-permission.
      }
      linkedHandle = null
      syncToolbarVisibility()
    }
    return "needs-permission"
  }

  async function linkSingleFile(copyPathFirst: boolean) {
    const localPath = getLocalFilePath(window.location)
    const targetPath =
      localPath ??
      (rootPath
        ? `${rootPath.replace(/\/+$/, "")}/${getSuggestedFilename(window)}`
        : null)
    if (copyPathFirst && targetPath) {
      copyTextNonBlocking(targetPath)
    }
    try {
      const picked = await pickHtmlFileHandle(window)
      if (!picked) return
      linkedDirHandle = null
      linkedHandle = picked
      writeEmbeddedStoreToDom(document, store)
      await writeStoreToFileHandle(picked, store)
      hasUnsavedChanges = false
      syncToolbarVisibility()
      if (savePopover.open) {
        savePopover.api.close()
      }
      toaster.success(`Linked ${picked.name}`, {
        description: "Comments now auto-save directly to this file",
      })
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return
      }
      toastError("Could not grant write access to that file")
    }
  }

  async function linkDirectory(forcePicker = false) {
    const localPath = getLocalFilePath(window.location)
    const folderPath =
      rootPath ?? (localPath ? localPath.replace(/\/[^/]+$/, "") : null)
    if (folderPath) {
      copyTextNonBlocking(folderPath)
    }
    try {
      let dirHandle = forcePicker ? null : linkedDirHandle ?? (await loadSavedDirectoryHandle())

      if (dirHandle) {
        const perm = dirHandle.requestPermission
          ? await dirHandle.requestPermission({ mode: "readwrite" })
          : "granted"
        if (perm !== "granted") {
          dirHandle = null
          await clearSavedDirectoryHandle()
        }
      }

      if (dirHandle) {
        const existingFile = await resolveFileHandleInDirectory(
          dirHandle,
          window.location.pathname
        )
        if (existingFile) {
          linkedDirHandle = dirHandle
          linkedHandle = existingFile
          writeEmbeddedStoreToDom(document, store)
          await writeStoreToFileHandle(existingFile, store)
          hasUnsavedChanges = false
          syncToolbarVisibility()
          if (savePopover.open) {
            savePopover.api.close()
          }
          toaster.success(`Saved to ${dirHandle.name}/${existingFile.name}`, {
            description: "Folder linked — all HTML files below it auto-save",
          })
          return
        }
        dirHandle = null
      }

      const pickedDir = await pickPrototypeDirectoryHandle(window)
      if (!pickedDir) return

      const matchedFile = await resolveFileHandleInDirectory(
        pickedDir,
        window.location.pathname
      )
      if (matchedFile) {
        linkedDirHandle = pickedDir
        linkedHandle = matchedFile
        await saveDirectoryHandle(pickedDir)
        writeEmbeddedStoreToDom(document, store)
        await writeStoreToFileHandle(matchedFile, store)
        hasUnsavedChanges = false
        syncToolbarVisibility()
        if (savePopover.open) {
          savePopover.api.close()
        }
        toaster.success(`Authorized folder "${pickedDir.name}"`, {
          description:
            window.location.protocol === "file:"
              ? `Saved ${matchedFile.name} (note: browsers isolate file:// pages across links)`
              : `Saved ${matchedFile.name} — all HTML files below it auto-save`,
        })
        return
      }

      toaster.error(
        `Could not find ${getSuggestedFilename(window)} in "${pickedDir.name}"`,
        { description: "Pick the folder that contains this HTML file" }
      )
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return
      }
      toastError("Could not authorize folder write access")
    }
  }

  let permPrimaryAction: () => void = () => {}
  let permSecondaryAction: () => void = () => {}
  let currentCopyablePath: string | null = null

  async function renderSavePopover() {
    const state = await refreshPermissionState()
    const localPath = getLocalFilePath(window.location)
    const isMac = isMacPlatform()
    currentCopyablePath = null

    if (state === "granted" && linkedHandle) {
      permDot.dataset.status = "open"
      permDot.style.background = "#16a34a"
      permBadge.dataset.state = "granted"
      permBadge.textContent = "Granted"
      const targetName = linkedDirHandle
        ? `${linkedDirHandle.name}/${linkedHandle.name}`
        : linkedHandle.name
      permCopy.textContent = `Auto-saving to ${targetName} on every edit.`
      permPathRow.hidden = true
      permPrimaryBtn.innerHTML = `${icons.saveSmall()}<span>Save now (${modKey}S)</span>`
      permPrimaryAction = () => {
        void writeCurrentLinkedFile()
      }
      permHint.hidden = true
      permSecondaryBtn.hidden = false
      permSecondaryBtn.textContent =
        supportsDirectoryAccess(window) && window.location.protocol !== "file:"
          ? "Switch folder…"
          : "Switch file…"
      permSecondaryAction = () => {
        if (supportsDirectoryAccess(window) && window.location.protocol !== "file:") {
          void linkDirectory(true)
        } else {
          void linkSingleFile(Boolean(localPath))
        }
      }
      return
    }

    if (state === "download") {
      permDot.dataset.status = "resolved"
      permDot.style.background = ""
      permBadge.dataset.state = "download"
      permBadge.textContent = "Download"
      permCopy.textContent =
        "This browser does not support direct file writes. Download an updated HTML copy or open in Chrome/Arc/Edge."
      permPathRow.hidden = true
      permPrimaryBtn.innerHTML = `${icons.downloadSmall()}<span>Download HTML with comments</span>`
      permPrimaryAction = downloadSnapshot
      permHint.hidden = true
      permSecondaryBtn.hidden = true
      return
    }

    // Needs write permission
    permDot.dataset.status = "needs-check"
    permDot.style.background = ""
    permBadge.dataset.state = "prompt"
    permBadge.textContent = "Not granted"

    if (localPath && supportsFileSystemAccess(window)) {
      currentCopyablePath = localPath
      permCopy.textContent =
        "Grant write access once so comments save straight into this HTML file."
      permPathRow.hidden = false
      permPathEl.textContent = localPath
      permPrimaryBtn.innerHTML = `${icons.linkFile()}<span>Copy path &amp; pick file…</span>`
      permPrimaryAction = () => {
        void linkSingleFile(true)
      }
      permHint.hidden = false
      permHint.innerHTML = isMac
        ? `In Finder: press <kbd>⌘⇧G</kbd>, paste <kbd>⌘V</kbd>, press <kbd>↵</kbd>`
        : `Paste the copied path into your file dialog to jump straight here.`
      if (supportsDirectoryAccess(window)) {
        permSecondaryBtn.hidden = false
        permSecondaryBtn.textContent = "Authorize folder…"
        permSecondaryAction = () => {
          void linkDirectory(true)
        }
      } else {
        permSecondaryBtn.hidden = true
      }
      return
    }

    if (supportsDirectoryAccess(window)) {
      permCopy.textContent =
        "Authorize your prototype folder once so every HTML file below it auto-saves."
      if (rootPath) {
        currentCopyablePath = rootPath
        permPathRow.hidden = false
        permPathEl.textContent = rootPath
        permPrimaryBtn.innerHTML = `${icons.linkFile()}<span>Copy path &amp; authorize folder…</span>`
        permHint.hidden = false
        permHint.innerHTML = isMac
          ? `In Finder: press <kbd>⌘⇧G</kbd>, paste <kbd>⌘V</kbd>, press <kbd>↵</kbd> — covers all files below.`
          : `Paste the copied path into the folder dialog — covers all files below.`
      } else {
        permPathRow.hidden = true
        permPrimaryBtn.innerHTML = `${icons.linkFile()}<span>Authorize folder…</span>`
        permHint.hidden = false
        permHint.textContent =
          "One grant covers this folder and all subfolders on this origin."
      }
      permPrimaryAction = () => {
        void linkDirectory(false)
      }
      if (supportsFileSystemAccess(window)) {
        permSecondaryBtn.hidden = false
        permSecondaryBtn.textContent = "Pick single file…"
        permSecondaryAction = () => {
          void linkSingleFile(Boolean(rootPath))
        }
      } else {
        permSecondaryBtn.hidden = true
      }
      return
    }

    // Single-file File System Access without file:// path
    permCopy.textContent =
      "Grant write access once so comments auto-save directly into this HTML file."
    if (rootPath) {
      currentCopyablePath = `${rootPath.replace(/\/+$/, "")}/${getSuggestedFilename(window)}`
      permPathRow.hidden = false
      permPathEl.textContent = currentCopyablePath
      permPrimaryBtn.innerHTML = `${icons.linkFile()}<span>Copy path &amp; pick file…</span>`
      permPrimaryAction = () => {
        void linkSingleFile(true)
      }
      permHint.hidden = false
      permHint.innerHTML = isMac
        ? `In Finder: press <kbd>⌘⇧G</kbd>, paste <kbd>⌘V</kbd>, press <kbd>↵</kbd>`
        : `Paste the copied path into your file dialog to jump straight here.`
    } else {
      permPathRow.hidden = true
      permPrimaryBtn.innerHTML = `${icons.linkFile()}<span>Pick HTML file…</span>`
      permPrimaryAction = () => {
        void linkSingleFile(false)
      }
      permHint.hidden = true
    }
    permSecondaryBtn.hidden = true
  }

  async function writeCurrentLinkedFile() {
    if (!linkedHandle) {
      await openSavePopover()
      return
    }
    writeEmbeddedStoreToDom(document, store)
    try {
      await writeStoreToFileHandle(linkedHandle, store)
      hasUnsavedChanges = false
      syncToolbarVisibility()
      if (savePopover.open) {
        savePopover.api.close()
      }
      toaster.success(`Saved to ${linkedHandle.name}`)
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return
      }
      linkedHandle = null
      syncToolbarVisibility()
      await openSavePopover()
    }
  }

  async function openSavePopover() {
    if (!expanded) {
      expanded = true
      syncToolbarVisibility()
    }
    await renderSavePopover()
    void savePopover.api.open({ anchor: saveBtn })
  }

  async function handleSaveShortcut() {
    const state = await refreshPermissionState()
    if (state === "granted") {
      await writeCurrentLinkedFile()
      return
    }
    if (state === "download") {
      downloadSnapshot()
      return
    }
    await openSavePopover()
  }

  permCopyPathBtn.addEventListener("click", async () => {
    if (!currentCopyablePath) return
    try {
      await navigator.clipboard.writeText(currentCopyablePath)
      toaster.success("Copied path", {
        description: isMacPlatform() ? "Press ⌘⇧G then ⌘V in Finder" : "Paste into the file dialog",
      })
    } catch {
      toastError("Clipboard unavailable")
    }
  })

  permPrimaryBtn.addEventListener("click", () => {
    permPrimaryAction()
  })

  permSecondaryBtn.addEventListener("click", () => {
    permSecondaryAction()
  })

  permDownloadBtn.addEventListener("click", () => {
    downloadSnapshot()
  })

  saveBtn.addEventListener("click", () => {
    if (savePopover.open) {
      savePopover.api.close()
      return
    }
    void openSavePopover()
  })

  clearBtn.addEventListener("click", async () => {
    if (store.threads.length === 0) return
    const result = await clearDialog.api.open()
    if (result.returnValue === "confirm") {
      store.threads = []
      activeThreadId = null
      if (popover.open) {
        popover.api.close()
      }
      persistStore()
      renderPins()
      toaster.info("Cleared all review comments")
    }
  })

  const onRelayout = () => positionAllPins()
  window.addEventListener("scroll", onRelayout, { passive: true })
  window.addEventListener("resize", onRelayout, { passive: true })

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && commenting) {
      event.preventDefault()
      setCommenting(false)
      return
    }
    if (
      (event.metaKey || event.ctrlKey) &&
      !event.altKey &&
      !event.shiftKey &&
      (event.key === "." || event.code === "Period")
    ) {
      event.preventDefault()
      setHidden(!hidden)
    }
  }
  window.addEventListener("keydown", onKeyDown)

  const offCommentShortcut = registerShortcut("c", () => {
    if (hidden) return
    if (!expanded) {
      expanded = true
      syncToolbarVisibility()
    }
    setCommenting(!commenting)
  })

  const offHideShortcut = registerShortcut("h", () => {
    if (hidden) return
    setPinsVisible(!pinsVisible)
  })

  const offSaveShortcut = registerShortcut(
    "mod+s",
    () => {
      if (hidden) return
      if (expanded || store.threads.length > 0) {
        void handleSaveShortcut()
      }
    },
    { allowInInput: true }
  )

  renderPins()

  return {
    host,
    root,
    getStore: () => store,
    setCommenting,
    expandToolbar: (next: boolean) => {
      expanded = next
      syncToolbarVisibility()
    },
    setHidden,
    isHidden: () => hidden,
    openThread: openThreadPopover,
    destroy: () => {
      offCommentShortcut()
      offHideShortcut()
      offSaveShortcut()
      window.removeEventListener("scroll", onRelayout)
      window.removeEventListener("resize", onRelayout)
      window.removeEventListener("keydown", onKeyDown)
      toaster.dismiss()
      document.documentElement.removeAttribute(COMMENTING_ATTR)
      host.remove()
    },
  }
}
