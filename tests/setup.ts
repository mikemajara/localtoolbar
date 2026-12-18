export {}

declare global {
  var __UI_SDK_STRICT__: boolean | undefined
}
globalThis.__UI_SDK_STRICT__ = true

globalThis.CSS ??= {
  escape: (value: string) => value.replace(/([^\w-])/g, "\\$1"),
} as typeof CSS

if (typeof CSSStyleSheet !== "undefined" && !CSSStyleSheet.prototype.replaceSync) {
  CSSStyleSheet.prototype.replaceSync = function () {}
}

if (typeof ShadowRoot !== "undefined" && !("adoptedStyleSheets" in ShadowRoot.prototype)) {
  const sheets = new WeakMap<ShadowRoot, CSSStyleSheet[]>()
  Object.defineProperty(ShadowRoot.prototype, "adoptedStyleSheets", {
    get() {
      return sheets.get(this) ?? []
    },
    set(value: CSSStyleSheet[]) {
      sheets.set(this, value)
    },
    configurable: true,
  })
}

HTMLElement.prototype.showPopover = function () {}
HTMLElement.prototype.hidePopover = function () {}
Element.prototype.getAnimations = () => []
Element.prototype.scrollIntoView = function () {}
Element.prototype.checkVisibility = () => true
Element.prototype.getClientRects = () => [] as unknown as DOMRectList
document.elementFromPoint = () => null
document.elementsFromPoint = () => []

globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const originalAttachInternals = HTMLElement.prototype.attachInternals
HTMLElement.prototype.attachInternals = function () {
  const internals = originalAttachInternals
    ? originalAttachInternals.call(this)
    : ({} as ElementInternals)
  const patched = internals as unknown as Record<string, unknown>
  patched.setFormValue ??= () => {}
  patched.setValidity ??= () => {}
  patched.checkValidity ??= () => true
  patched.reportValidity ??= () => true
  patched.states ??= new Set()
  return internals
}

document.head.append(
  Object.assign(document.createElement("style"), {
    textContent: "[popover] { display: block !important }",
  })
)
