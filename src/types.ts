export type ThreadKind = "element" | "point" | "area"

export type ThreadStatus = "open" | "needs-check" | "resolved"

export interface ReviewMessage {
  author: string
  at: string
  text: string
}

export interface ReviewOffset {
  x: number
  y: number
}

export interface ReviewRect {
  x: number
  y: number
  width: number
  height: number
}

export interface ReviewThread {
  id: string
  number: number
  kind: ThreadKind
  status: ThreadStatus
  selector: string | null
  anchorId: string | null
  tag: string
  quote: string | null
  offset: ReviewOffset | null
  page: ReviewOffset
  rect: ReviewRect | null
  messages: ReviewMessage[]
}

export interface ReviewStore {
  version: 1
  nextNumber: number
  updatedAt: string
  threads: ReviewThread[]
}

export const COMMENTS_SCRIPT_ID = "localtoolbar-comments"
export const LAYER_SCRIPT_ID = "localtoolbar"
export const HOST_TAG = "localtoolbar-root"
export const ANCHOR_ATTR = "data-localtoolbar-id"
export const COMMENTING_ATTR = "data-localtoolbar-commenting"
