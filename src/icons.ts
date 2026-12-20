import {
  ArrowUp,
  Check,
  Copy,
  createElement,
  Download,
  Eye,
  EyeOff,
  FolderOpen,
  MessageCircle,
  MessageSquarePlus,
  Minimize2,
  RotateCcw,
  Save,
  Trash2,
  X,
  type IconNode,
} from "lucide"

export function iconMarkup(icon: IconNode, size = 16): string {
  const el = createElement(icon, {
    width: String(size),
    height: String(size),
    "stroke-width": "1.75",
    "aria-hidden": "true",
  })
  return el.outerHTML
}

export const icons = {
  bubble: () => iconMarkup(MessageCircle, 19),
  commentAdd: () => iconMarkup(MessageSquarePlus, 17),
  eye: () => iconMarkup(Eye, 17),
  eyeOff: () => iconMarkup(EyeOff, 17),
  copy: () => iconMarkup(Copy, 16),
  copySmall: () => iconMarkup(Copy, 13),
  save: () => iconMarkup(Save, 16),
  saveSmall: () => iconMarkup(Save, 14),
  download: () => iconMarkup(Download, 16),
  downloadSmall: () => iconMarkup(Download, 13),
  linkFile: () => iconMarkup(FolderOpen, 14),
  trash: () => iconMarkup(Trash2, 14),
  toolbarTrash: () => iconMarkup(Trash2, 16),
  collapse: () => iconMarkup(Minimize2, 15),
  close: () => iconMarkup(X, 15),
  toolbarClose: () => iconMarkup(X, 16),
  check: () => iconMarkup(Check, 14),
  reopen: () => iconMarkup(RotateCcw, 14),
  send: () => iconMarkup(ArrowUp, 14),
}
