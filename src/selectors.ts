import { ANCHOR_ATTR, HOST_TAG, type ReviewRect, type ReviewThread } from "./types"

function escapeIdent(value: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(value)
  }
  return value.replace(/([^\w-])/g, "\\$1")
}

export function isReviewNode(node: EventTarget | null): boolean {
  if (!(node instanceof Node)) {
    return false
  }
  let current: Node | null = node
  while (current) {
    if (
      current instanceof Element &&
      current.tagName.toLowerCase() === HOST_TAG
    ) {
      return true
    }
    if (current instanceof ShadowRoot) {
      current = current.host
      continue
    }
    current = current.parentNode
  }
  return false
}

export function isMeaningfulElement(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement)) {
    return false
  }
  const tag = el.tagName.toLowerCase()
  if (tag === "html" || tag === "body" || tag === HOST_TAG) {
    return false
  }
  return true
}

export function elementFromViewportPoint(
  doc: Document,
  clientX: number,
  clientY: number
): HTMLElement | null {
  const stack = doc.elementsFromPoint
    ? doc.elementsFromPoint(clientX, clientY)
    : [doc.elementFromPoint(clientX, clientY)].filter(
        (el): el is Element => el !== null
      )
  for (const el of stack) {
    if (isReviewNode(el)) {
      continue
    }
    if (isMeaningfulElement(el)) {
      return el
    }
  }
  return null
}

export function describeElementTag(el: HTMLElement): string {
  const anchorId = el.getAttribute(ANCHOR_ATTR)
  if (anchorId) {
    return `#${anchorId}`
  }
  const tag = el.tagName.toLowerCase()
  if (el.id) {
    return `${tag}#${el.id}`
  }
  const classes = Array.from(el.classList)
    .filter((name) => !name.startsWith("is-") && name.length <= 28)
    .slice(0, 2)
  if (classes.length > 0) {
    return `${tag}.${classes.join(".")}`
  }
  return tag
}

export function buildSelector(el: HTMLElement, doc: Document): string {
  const anchorId = el.getAttribute(ANCHOR_ATTR)
  if (anchorId) {
    return `[${ANCHOR_ATTR}="${escapeIdent(anchorId)}"]`
  }
  if (el.id) {
    const idSelector = `#${escapeIdent(el.id)}`
    if (doc.querySelectorAll(idSelector).length === 1) {
      return idSelector
    }
  }

  const segments: string[] = []
  let current: HTMLElement | null = el
  while (current && current !== doc.body && segments.length < 5) {
    const tag = current.tagName.toLowerCase()
    const currentAnchorId = current.getAttribute(ANCHOR_ATTR)
    if (currentAnchorId) {
      segments.unshift(`[${ANCHOR_ATTR}="${escapeIdent(currentAnchorId)}"]`)
      break
    }
    if (current.id) {
      segments.unshift(`#${escapeIdent(current.id)}`)
      break
    }

    const classes = Array.from(current.classList)
      .filter((name) => /^[a-zA-Z_-][\w-]*$/.test(name) && name.length <= 32)
      .slice(0, 2)
    let part =
      classes.length > 0
        ? `${tag}.${classes.map(escapeIdent).join(".")}`
        : tag

    const parent: HTMLElement | null = current.parentElement
    if (parent) {
      const sameSiblings = Array.from(parent.children).filter(
        (child) => child.tagName === current!.tagName
      )
      if (sameSiblings.length > 1) {
        const index = sameSiblings.indexOf(current) + 1
        part += `:nth-of-type(${index})`
      }
    }
    segments.unshift(part)

    const candidate = segments.join(" > ")
    try {
      if (doc.querySelectorAll(candidate).length === 1) {
        return candidate
      }
    } catch {
      // Continue climbing when a candidate selector is invalid.
    }
    current = parent
  }

  return segments.join(" > ") || el.tagName.toLowerCase()
}

export function extractElementQuote(el: HTMLElement): string | null {
  const label =
    el.getAttribute("aria-label") ||
    (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement
      ? el.placeholder || el.value
      : el.innerText || el.textContent)
  if (!label) {
    return null
  }
  const compact = label.replace(/\s+/g, " ").trim()
  if (!compact) {
    return null
  }
  return compact.length > 84 ? `${compact.slice(0, 81)}…` : compact
}

export interface ResolvedPosition {
  pinX: number
  pinY: number
  rect: ReviewRect | null
  attached: boolean
}

export function findThreadElement(
  doc: Document,
  thread: ReviewThread
): HTMLElement | null {
  if (thread.anchorId) {
    const byAnchor = doc.querySelector<HTMLElement>(
      `[${ANCHOR_ATTR}="${escapeIdent(thread.anchorId)}"]`
    )
    if (byAnchor) {
      return byAnchor
    }
  }
  if (thread.selector) {
    try {
      const bySelector = doc.querySelector<HTMLElement>(thread.selector)
      if (bySelector) {
        return bySelector
      }
    } catch {
      return null
    }
  }
  return null
}

export function resolveThreadViewportPosition(
  doc: Document,
  win: Window,
  thread: ReviewThread
): ResolvedPosition {
  const scrollX = win.scrollX || 0
  const scrollY = win.scrollY || 0

  if (thread.kind === "area" && thread.rect) {
    const rect: ReviewRect = {
      x: thread.rect.x - scrollX,
      y: thread.rect.y - scrollY,
      width: thread.rect.width,
      height: thread.rect.height,
    }
    return {
      pinX: rect.x + rect.width,
      pinY: rect.y,
      rect,
      attached: true,
    }
  }

  if (thread.kind === "element") {
    const target = findThreadElement(doc, thread)
    if (target) {
      const box = target.getBoundingClientRect()
      if (box.width > 0 || box.height > 0) {
        const ox = thread.offset?.x ?? 0.5
        const oy = thread.offset?.y ?? 0.5
        return {
          pinX: box.left + box.width * ox,
          pinY: box.top + box.height * oy,
          rect: null,
          attached: true,
        }
      }
    }
  }

  return {
    pinX: thread.page.x - scrollX,
    pinY: thread.page.y - scrollY,
    rect: null,
    attached: thread.kind === "point",
  }
}
