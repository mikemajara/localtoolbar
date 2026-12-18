import { shouldActivate } from "./activation"
import {
  mountLocalToolbar,
  readScriptOptions,
  type LocalToolbarHandle,
} from "./localtoolbar"

declare global {
  interface Window {
    __LOCALTOOLBAR__?: LocalToolbarHandle
  }
}

function boot() {
  if (!shouldActivate()) {
    return
  }
  window.__LOCALTOOLBAR__ = mountLocalToolbar(readScriptOptions())
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot, { once: true })
} else {
  boot()
}
