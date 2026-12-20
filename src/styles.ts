export const LOCALTOOLBAR_STYLES = `
@layer ui-sdk;

:host {
  all: initial;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
  color-scheme: light;
  --lt-ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --lt-ink: #171717;
  --lt-muted: #666666;
  --lt-subtle: #a1a1aa;
  --lt-border: rgba(0, 0, 0, 0.08);
  --lt-border-subtle: rgba(0, 0, 0, 0.06);
  --lt-surface: #ffffff;
  --lt-surface-subtle: #fafafa;
  --lt-pill: #141416;
  --lt-pill-hover: rgba(255, 255, 255, 0.12);
  --lt-pill-border: rgba(255, 255, 255, 0.14);
  --lt-pill-fg: #f4f4f5;
  --lt-blue: #2563eb;
  --lt-blue-hover: #1d4ed8;
  --lt-green: #16a34a;
  --lt-green-pin: #15803d;
  --lt-amber: #f59e0b;
  --lt-amber-ink: #141416;
  --lt-resolved: #52525b;
  --lt-danger: #dc2626;
  --lt-shadow-pill: 0 14px 36px rgba(0, 0, 0, 0.28), 0 2px 8px rgba(0, 0, 0, 0.16);
  --lt-shadow-card: 0 12px 32px -4px rgba(0, 0, 0, 0.12), 0 4px 12px -2px rgba(0, 0, 0, 0.06), 0 0 0 1px rgba(0, 0, 0, 0.06);
  --lt-shadow-pin: 0 4px 12px rgba(15, 23, 42, 0.24), 0 1px 3px rgba(15, 23, 42, 0.16);
}

*, *::before, *::after {
  box-sizing: border-box;
}

[hidden] {
  display: none !important;
}

.lt-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.lt-overlay {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 2147483640;
}

/* Capture layer active during commenting mode or bubble drag-to-place */
.lt-capture {
  position: fixed;
  inset: 0;
  z-index: 2147483641;
  pointer-events: auto;
  cursor: none;
  touch-action: none;
}

/* DevTools-style element highlight box */
.lt-highlight {
  position: fixed;
  top: 0;
  left: 0;
  pointer-events: none;
  z-index: 2147483642;
  border: 2px solid var(--lt-blue);
  background: rgba(37, 99, 235, 0.08);
  border-radius: 6px;
  transition: transform 90ms var(--lt-ease-out), width 90ms var(--lt-ease-out), height 90ms var(--lt-ease-out), opacity 120ms ease;
  will-change: transform, width, height;
}

.lt-highlight-tag {
  position: absolute;
  left: -2px;
  top: -26px;
  max-width: 260px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 2px 8px;
  border-radius: 5px;
  background: var(--lt-pill);
  color: var(--lt-pill-fg);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  line-height: 18px;
  font-weight: 500;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
}

.lt-highlight[data-tag-inside] .lt-highlight-tag {
  top: 4px;
  left: 4px;
}

/* Live drag-to-select area box */
.lt-marquee {
  position: fixed;
  top: 0;
  left: 0;
  pointer-events: none;
  z-index: 2147483643;
  border: 2px dashed var(--lt-green);
  background: rgba(22, 163, 74, 0.09);
  border-radius: 8px;
}

/* Figma-like comment bubble cursor */
.lt-cursor {
  position: fixed;
  top: 0;
  left: 0;
  pointer-events: none;
  z-index: 2147483647;
  will-change: transform;
  display: flex;
  align-items: center;
  gap: 6px;
}

.lt-cursor-bubble {
  width: 30px;
  height: 30px;
  border-radius: 15px 15px 15px 3px;
  background: var(--lt-blue);
  color: #ffffff;
  border: 2px solid #ffffff;
  box-shadow: var(--lt-shadow-pin);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
  transform: translate(0, -100%);
}

.lt-cursor[data-mode="area"] .lt-cursor-bubble {
  border-radius: 8px 8px 8px 3px;
  background: var(--lt-green-pin);
}

.lt-cursor[data-mode="free"] .lt-cursor-bubble {
  background: var(--lt-pill);
}

.lt-cursor-hint {
  transform: translate(0, -100%);
  padding: 3px 8px;
  border-radius: 6px;
  background: rgba(20, 20, 22, 0.92);
  color: var(--lt-pill-fg);
  font-size: 11px;
  line-height: 15px;
  font-weight: 500;
  white-space: nowrap;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.22);
}

/* Pins & area boxes layer */
.lt-pins {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 2147483642;
}

.lt-area-box {
  position: fixed;
  top: 0;
  left: 0;
  pointer-events: none;
  border: 2px dashed var(--lt-green);
  background: rgba(22, 163, 74, 0.06);
  border-radius: 10px;
  transition: opacity 150ms ease;
}

.lt-area-box[data-status="resolved"] {
  border-color: var(--lt-resolved);
  background: rgba(82, 82, 91, 0.04);
  opacity: 0.55;
}

.lt-pin {
  position: fixed;
  top: 0;
  left: 0;
  pointer-events: auto;
  width: 28px;
  height: 28px;
  padding: 0;
  border-radius: 9999px;
  border: 2px solid rgba(255, 255, 255, 0.96);
  background: var(--lt-blue);
  color: #ffffff;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: var(--lt-shadow-pin);
  transform: translate(-50%, -50%) scale(1);
  transition: transform 160ms var(--lt-ease-out), opacity 160ms ease, box-shadow 160ms ease;
  user-select: none;
  touch-action: none;
}

.lt-pin[data-kind="area"] {
  border-radius: 8px;
  background: var(--lt-green-pin);
}

.lt-pin[data-status="needs-check"] {
  background: var(--lt-amber);
  color: var(--lt-amber-ink);
}

.lt-pin[data-status="resolved"] {
  background: var(--lt-resolved);
  color: #ffffff;
  opacity: 0.72;
}

.lt-pin[data-active],
.lt-pin:focus-visible {
  outline: 2px solid var(--lt-blue);
  outline-offset: 2px;
  transform: translate(-50%, -50%) scale(1.12);
}

@media (hover: hover) and (pointer: fine) {
  .lt-pin:hover {
    transform: translate(-50%, -50%) scale(1.1);
  }
}

.lt-pin:active {
  transform: translate(-50%, -50%) scale(0.96);
}

/* Floating dock (bottom-right) */
.lt-dock {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 2147483645;
  pointer-events: auto;
  display: flex;
  align-items: center;
  justify-content: flex-end;
}

.lt-bubble-btn {
  position: relative;
  width: 44px;
  height: 44px;
  padding: 0;
  border-radius: 9999px;
  border: 1px solid var(--lt-pill-border);
  background: var(--lt-pill);
  color: var(--lt-pill-fg);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: grab;
  box-shadow: var(--lt-shadow-pill);
  transition: transform 160ms var(--lt-ease-out), background-color 140ms ease;
  user-select: none;
  touch-action: none;
}

.lt-bubble-btn:active {
  cursor: grabbing;
  transform: scale(0.95);
}

.lt-bubble-btn:focus-visible {
  outline: 2px solid var(--lt-blue);
  outline-offset: 3px;
}

@media (hover: hover) and (pointer: fine) {
  .lt-bubble-btn:hover {
    transform: translateY(-1px);
  }
}

.lt-bubble-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 19px;
  height: 19px;
  padding: 0 5px;
  border-radius: 9999px;
  background: var(--lt-blue);
  color: #ffffff;
  border: 2px solid #ffffff;
  font-size: 10px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 15px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

/* Expanded dark pill toolbar */
ui-toolbar.lt-toolbar {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 6px 8px;
  border-radius: 9999px;
  background: var(--lt-pill);
  border: 1px solid var(--lt-pill-border);
  box-shadow: var(--lt-shadow-pill);
  transition: transform 180ms var(--lt-ease-out), opacity 160ms var(--lt-ease-out);
}

.lt-tool-btn {
  position: relative;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: var(--lt-pill-fg);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease, transform 140ms var(--lt-ease-out);
  touch-action: none;
}

.lt-tool-btn:focus-visible {
  outline: 2px solid #60a5fa;
  outline-offset: 2px;
}

@media (hover: hover) and (pointer: fine) {
  .lt-tool-btn:hover {
    background: var(--lt-pill-hover);
  }
}

.lt-tool-btn:active {
  transform: scale(0.94);
}

.lt-tool-btn[data-pressed] {
  background: var(--lt-blue);
  color: #ffffff;
}

.lt-tool-btn[data-kind="visibility"][data-pressed] {
  background: rgba(255, 255, 255, 0.16);
  color: #ffffff;
}

.lt-tool-btn[data-disabled] {
  opacity: 0.4;
  cursor: not-allowed;
}

.lt-linked-dot {
  position: absolute;
  right: 5px;
  top: 5px;
  width: 7px;
  height: 7px;
  border-radius: 9999px;
  background: #22c55e;
  border: 1.5px solid var(--lt-pill);
}

.lt-dirty-dot {
  position: absolute;
  right: 5px;
  top: 5px;
  width: 7px;
  height: 7px;
  border-radius: 9999px;
  background: var(--lt-amber);
  border: 1.5px solid var(--lt-pill);
}

ui-toolbar-separator.lt-sep {
  display: block;
  width: 1px;
  height: 18px;
  margin: 0 4px;
  background: rgba(255, 255, 255, 0.16);
}

/* Tooltips */
ui-tooltip-content.lt-tooltip {
  padding: 5px 9px;
  border-radius: 7px;
  background: #18181b;
  color: #fafafa;
  border: 1px solid rgba(255, 255, 255, 0.12);
  font-size: 12px;
  line-height: 16px;
  font-weight: 500;
  white-space: nowrap;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.24);
  transform-origin: var(--transform-origin);
  transition: opacity 125ms var(--lt-ease-out), transform 125ms var(--lt-ease-out);
}

ui-tooltip-content.lt-tooltip:is([data-starting-style], [data-ending-style]) {
  opacity: 0;
  transform: scale(0.96);
}

ui-tooltip-content.lt-tooltip[data-instant] {
  transition: none;
}

/* Minimalist Vercel-style comment popover */
ui-popover-content.lt-popover {
  pointer-events: auto;
  width: 304px;
  max-width: calc(100vw - 24px);
  max-height: min(460px, var(--available-height, 460px));
  display: flex;
  flex-direction: column;
  padding: 0;
  border-radius: 12px;
  background: var(--lt-surface);
  color: var(--lt-ink);
  border: 0;
  box-shadow: var(--lt-shadow-card);
  overflow: hidden;
  transform-origin: var(--transform-origin);
  transition: opacity 150ms var(--lt-ease-out), transform 150ms var(--lt-ease-out);
}

ui-popover-content.lt-popover:is([data-starting-style], [data-ending-style]) {
  opacity: 0;
  transform: scale(0.96);
}

.lt-pop-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 8px 8px 12px;
  border-bottom: 1px solid var(--lt-border-subtle);
  background: var(--lt-surface);
}

.lt-pop-dot {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 9999px;
  background: var(--lt-blue);
}

.lt-pop-dot[data-kind="area"] {
  border-radius: 2px;
  background: var(--lt-green-pin);
}

.lt-pop-dot[data-status="needs-check"] {
  background: var(--lt-amber);
}

.lt-pop-dot[data-status="resolved"] {
  background: var(--lt-resolved);
}

.lt-pop-title-wrap {
  min-width: 0;
  flex: 1;
}

ui-popover-title.lt-pop-title {
  display: block;
  margin: 0;
  font-size: 11.5px;
  line-height: 16px;
  font-weight: 500;
  color: var(--lt-muted);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

ui-popover-description.lt-pop-desc {
  display: block;
  margin: 1px 0 0;
  font-size: 11px;
  line-height: 14px;
  color: var(--lt-subtle);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lt-pop-actions {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.lt-icon-btn {
  flex: none;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--lt-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease, transform 120ms var(--lt-ease-out);
}

@media (hover: hover) and (pointer: fine) {
  .lt-icon-btn:hover {
    background: rgba(0, 0, 0, 0.05);
    color: var(--lt-ink);
  }

  .lt-icon-btn[data-variant="danger"]:hover {
    background: #fef2f2;
    color: var(--lt-danger);
  }
}

.lt-icon-btn[data-resolved="true"] {
  color: var(--lt-green-pin);
}

.lt-icon-btn:active {
  transform: scale(0.94);
}

.lt-icon-btn:focus-visible {
  outline: 2px solid var(--lt-ink);
  outline-offset: 1px;
}

.lt-messages {
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  max-height: 220px;
  border-bottom: 1px solid var(--lt-border-subtle);
}

.lt-msg {
  padding: 10px 12px;
  background: var(--lt-surface);
}

.lt-msg + .lt-msg {
  border-top: 1px solid var(--lt-border-subtle);
}

.lt-msg[data-role="reply"],
.lt-msg[data-author="agent"] {
  background: var(--lt-surface-subtle);
  box-shadow: inset 2px 0 0 var(--lt-ink);
}

.lt-msg-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 3px;
  font-size: 11px;
  line-height: 14px;
}

.lt-msg-author {
  font-weight: 600;
  color: var(--lt-ink);
  text-transform: capitalize;
}

.lt-msg-time {
  color: var(--lt-subtle);
  font-variant-numeric: tabular-nums;
}

.lt-msg-text {
  margin: 0;
  font-size: 13px;
  line-height: 19px;
  color: var(--lt-ink);
  white-space: pre-wrap;
  word-break: break-word;
}

.lt-form {
  display: flex;
  flex-direction: column;
  padding: 0;
}

ui-field.lt-field {
  display: flex;
  flex-direction: column;
}

.lt-textarea {
  width: 100%;
  min-height: 54px;
  max-height: 160px;
  padding: 10px 12px 6px;
  border: 0;
  background: transparent;
  color: var(--lt-ink);
  font-family: inherit;
  font-size: 13px;
  line-height: 19px;
  resize: none;
  outline: none;
}

.lt-textarea::placeholder {
  color: var(--lt-subtle);
}

.lt-form-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 10px 10px 12px;
}

.lt-form-meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.lt-status-pill {
  flex: none;
  padding: 1px 6px;
  border-radius: 9999px;
  font-size: 10.5px;
  line-height: 16px;
  font-weight: 500;
  background: #f4f4f5;
  color: #52525b;
}

.lt-status-pill[data-status="needs-check"] {
  background: #fef3c7;
  color: #92400e;
}

.lt-kbd-hint {
  font-size: 11px;
  color: var(--lt-subtle);
  font-variant-numeric: tabular-nums;
}

.lt-submit-btn {
  height: 26px;
  padding: 0 10px 0 9px;
  border-radius: 9999px;
  border: 0;
  background: var(--lt-ink);
  color: #ffffff;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  transition: background-color 120ms ease, transform 140ms var(--lt-ease-out), opacity 120ms ease;
}

@media (hover: hover) and (pointer: fine) {
  .lt-submit-btn:hover {
    background: #000000;
  }
}

.lt-submit-btn:active {
  transform: scale(0.96);
}

.lt-submit-btn:focus-visible {
  outline: 2px solid var(--lt-ink);
  outline-offset: 2px;
}

.lt-btn {
  height: 30px;
  padding: 0 11px;
  border-radius: 8px;
  border: 1px solid var(--lt-border);
  background: #ffffff;
  color: var(--lt-ink);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease, transform 140ms var(--lt-ease-out);
}

@media (hover: hover) and (pointer: fine) {
  .lt-btn:hover {
    background: var(--lt-surface-subtle);
  }
}

.lt-btn:active {
  transform: scale(0.97);
}

.lt-btn:focus-visible {
  outline: 2px solid var(--lt-ink);
  outline-offset: 2px;
}

.lt-btn[data-variant="danger"] {
  color: var(--lt-danger);
  border-color: #fecaca;
}

@media (hover: hover) and (pointer: fine) {
  .lt-btn[data-variant="danger"]:hover {
    background: #fef2f2;
  }
}

/* Alert dialog for Clear All */
ui-alert-dialog-backdrop.lt-backdrop {
  pointer-events: auto;
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.36);
  backdrop-filter: blur(2px);
  transition: opacity 160ms var(--lt-ease-out);
}

ui-alert-dialog-backdrop.lt-backdrop:is([data-starting-style], [data-ending-style]) {
  opacity: 0;
}

ui-alert-dialog-content.lt-alert {
  pointer-events: auto;
  width: 340px;
  max-width: calc(100vw - 32px);
  margin: auto;
  padding: 18px;
  border-radius: 12px;
  background: var(--lt-surface);
  color: var(--lt-ink);
  border: 0;
  box-shadow: var(--lt-shadow-card);
  display: flex;
  flex-direction: column;
  gap: 14px;
  transition: opacity 160ms var(--lt-ease-out), transform 160ms var(--lt-ease-out);
}

ui-alert-dialog-content.lt-alert:is([data-starting-style], [data-ending-style]) {
  opacity: 0;
  transform: scale(0.96);
}

ui-alert-dialog-title.lt-alert-title {
  display: block;
  font-size: 14px;
  line-height: 20px;
  font-weight: 600;
  color: var(--lt-ink);
}

ui-alert-dialog-description.lt-alert-desc {
  display: block;
  margin-top: 4px;
  font-size: 13px;
  line-height: 18px;
  color: var(--lt-muted);
}

.lt-alert-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

/* Toast region (Sonner-style) */
ui-toast-region.lt-toasts {
  position: fixed;
  inset: auto 20px 76px auto;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  overflow: visible;
  width: 300px;
  max-width: calc(100vw - 40px);
  height: var(--toast-front-height, 0px);
  z-index: 2147483646;
  pointer-events: none;
}

ui-toast-region.lt-toasts[data-expanded] {
  height: calc(var(--toast-stack-height, 0px) + (var(--toast-count, 1) - 1) * 8px);
}

ui-toast.lt-toast {
  pointer-events: auto;
  --y: calc(var(--toast-index, 0) * -8px);
  position: absolute;
  inset-inline: 0;
  bottom: 0;
  z-index: calc(100 - var(--toast-index, 0));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 13px;
  border-radius: 11px;
  background: var(--lt-pill);
  color: var(--lt-pill-fg);
  border: 1px solid var(--lt-pill-border);
  box-shadow: var(--lt-shadow-pill);
  font-size: 12.5px;
  line-height: 17px;
  height: var(--toast-height);
  translate: var(--toast-swipe-x, 0px) calc(var(--y) + var(--toast-swipe-y, 0px));
  scale: calc(1 - var(--toast-index, 0) * 0.04);
  transition: translate 240ms var(--lt-ease-out), scale 240ms var(--lt-ease-out), opacity 200ms ease, height 240ms var(--lt-ease-out);
  user-select: none;
}

ui-toast.lt-toast[data-expanded] {
  --y: calc(-1 * (var(--toast-offset, 0px) + var(--toast-index, 0) * 8px));
  scale: 1;
}

ui-toast.lt-toast[data-starting-style] {
  opacity: 0;
  translate: 0 12px;
}

ui-toast.lt-toast[data-ending-style] {
  opacity: 0;
  scale: 0.96;
}

ui-toast-title.lt-toast-title {
  display: block;
  font-weight: 600;
}

ui-toast-description.lt-toast-desc {
  display: block;
  font-size: 11.5px;
  color: #a1a1aa;
}

/* Save & file permissions popover */
.lt-perm-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
}

.lt-perm-copy {
  margin: 0;
  font-size: 12.5px;
  line-height: 18px;
  color: var(--lt-muted);
}

.lt-perm-badge {
  flex: none;
  padding: 1px 7px;
  border-radius: 9999px;
  font-size: 10.5px;
  line-height: 16px;
  font-weight: 500;
  background: #fef3c7;
  color: #92400e;
}

.lt-perm-badge[data-state="granted"] {
  background: #dcfce7;
  color: #166534;
}

.lt-perm-badge[data-state="download"] {
  background: #f4f4f5;
  color: #52525b;
}

.lt-perm-path-row {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 7px 8px 7px 10px;
  border-radius: 8px;
  background: var(--lt-surface-subtle);
  border: 1px solid var(--lt-border-subtle);
}

.lt-perm-path {
  flex: 1;
  min-width: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  line-height: 16px;
  color: var(--lt-ink);
  word-break: break-all;
}

.lt-perm-primary {
  width: 100%;
  height: 32px;
  padding: 0 12px;
  border-radius: 8px;
  border: 0;
  background: var(--lt-ink);
  color: #ffffff;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  transition: background-color 120ms ease, transform 140ms var(--lt-ease-out);
}

@media (hover: hover) and (pointer: fine) {
  .lt-perm-primary:hover {
    background: #000000;
  }
}

.lt-perm-primary:active {
  transform: scale(0.98);
}

.lt-perm-primary:focus-visible {
  outline: 2px solid var(--lt-ink);
  outline-offset: 2px;
}

.lt-perm-hint {
  margin: 0;
  font-size: 11px;
  line-height: 15px;
  color: var(--lt-subtle);
}

.lt-perm-hint kbd {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 10.5px;
  color: var(--lt-ink);
  background: #f4f4f5;
  border: 1px solid var(--lt-border);
  border-radius: 4px;
  padding: 0 4px;
}

.lt-perm-links {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 2px;
  border-top: 1px solid var(--lt-border-subtle);
}

.lt-perm-link-btn {
  padding: 6px 0 0;
  border: 0;
  background: transparent;
  color: var(--lt-muted);
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  transition: color 120ms ease;
}

@media (hover: hover) and (pointer: fine) {
  .lt-perm-link-btn:hover {
    color: var(--lt-ink);
  }
}

.lt-perm-link-btn:focus-visible {
  outline: 2px solid var(--lt-ink);
  outline-offset: 2px;
  border-radius: 4px;
}

@media (prefers-reduced-motion: reduce) {
  .lt-highlight,
  .lt-pin,
  .lt-bubble-btn,
  .lt-tool-btn,
  .lt-btn,
  .lt-submit-btn,
  .lt-icon-btn,
  ui-popover-content.lt-popover,
  ui-tooltip-content.lt-tooltip,
  ui-alert-dialog-content.lt-alert,
  ui-toast.lt-toast {
    transition-property: opacity, background-color, color;
  }
}

@media print {
  :host,
  .lt-overlay {
    display: none !important;
  }
}
`
