import { createAgent } from "@ui-sdk/web/agent"
import { afterEach, describe, expect, test } from "vitest"
import { shouldActivate } from "../src/activation"
import {
  mountLocalToolbar,
  readScriptOptions,
  type LocalToolbarHandle,
} from "../src/localtoolbar"
import {
  formatMarkdownExport,
  getCandidateRelativePaths,
  getLocalFilePath,
  readEmbeddedStore,
  replaceEmbeddedStoreInHtml,
  resolveFileHandleInDirectory,
  type FileSystemDirectoryHandleLike,
  type FileSystemFileHandleLike,
} from "../src/storage"
import { LOCALTOOLBAR_STYLES } from "../src/styles"
import type { ReviewStore } from "../src/types"

let handle: LocalToolbarHandle | null = null

afterEach(() => {
  handle?.destroy()
  handle = null
  document.body.innerHTML = ""
})

const tick = () => new Promise((resolve) => setTimeout(resolve, 20))

describe("activation & print styles", () => {
  test("respects ?localtoolbar=0 / ?localtoolbar=1 across protocols", () => {
    expect(shouldActivate({ protocol: "file:", search: "" })).toBe(true)
    expect(shouldActivate({ protocol: "http:", search: "" })).toBe(true)
    expect(shouldActivate({ protocol: "about:", search: "" })).toBe(true)
    expect(shouldActivate({ protocol: "https:", search: "" })).toBe(false)

    expect(shouldActivate({ protocol: "file:", search: "?localtoolbar=0" })).toBe(false)
    expect(shouldActivate({ protocol: "http:", search: "?localtoolbar=false" })).toBe(false)
    expect(shouldActivate({ protocol: "https:", search: "?localtoolbar=1" })).toBe(true)
    expect(shouldActivate({ protocol: "https:", search: "?localtoolbar=true" })).toBe(true)
  })

  test("hides entire overlay in @media print", () => {
    expect(LOCALTOOLBAR_STYLES).toMatch(/@media print\s*\{[\s\S]*:host[\s\S]*\.lt-overlay[\s\S]*display:\s*none\s*!important/)
  })
})

describe("storage", () => {
  test("surgically replaces only the embedded localtoolbar-comments script block", () => {
    const raw = `<!DOCTYPE html>
<html>
<body>
  <main data-keep="exact"><button class="cta">Go</button></main>
  <script type="application/json" id="localtoolbar-comments">
  {"version":1,"nextNumber":1,"updatedAt":"2026-01-01T00:00:00Z","threads":[]}
  </script>
  <script id="localtoolbar">console.log("keep");</script>
</body>
</html>`

    const store: ReviewStore = {
      version: 1,
      nextNumber: 2,
      updatedAt: "2026-12-15T19:00:00.000Z",
      threads: [
        {
          id: "t_1",
          number: 1,
          kind: "element",
          status: "open",
          selector: "button.cta",
          anchorId: null,
          tag: "button.cta",
          quote: "Go",
          offset: { x: 0.5, y: 0.5 },
          page: { x: 100, y: 80 },
          rect: null,
          messages: [
            {
              author: "reviewer",
              at: "2026-12-15T19:00:00.000Z",
              text: "Avoid </script> breaking HTML",
            },
          ],
        },
      ],
    }

    const updated = replaceEmbeddedStoreInHtml(raw, store)
    expect(updated).toContain('<main data-keep="exact"><button class="cta">Go</button></main>')
    expect(updated).toContain('<script id="localtoolbar">console.log("keep");</script>')
    expect(updated).toContain("Avoid <\\/script> breaking HTML")
    expect(updated.match(/id="localtoolbar-comments"/g)?.length).toBe(1)
  })

  test("decodes local file:// paths cleanly and returns null for http(s)", () => {
    expect(
      getLocalFilePath({ protocol: "file:", pathname: "/Users/miguel/My%20Proto/index.html" })
    ).toBe("/Users/miguel/My Proto/index.html")
    expect(
      getLocalFilePath({ protocol: "file:", pathname: "/C:/Users/miguel/index.html" })
    ).toBe("C:/Users/miguel/index.html")
    expect(
      getLocalFilePath({ protocol: "http:", pathname: "/index.html" })
    ).toBeNull()
  })

  test("resolves HTML files across root, nested folders, and picked subfolders", async () => {
    expect(getCandidateRelativePaths("/", "proto")).toEqual([["index.html"]])
    expect(getCandidateRelativePaths("/flows/detail.html", "proto")).toEqual([
      ["flows", "detail.html"],
      ["detail.html"],
    ])
    expect(getCandidateRelativePaths("/Users/m/proto/flows/detail.html", "proto")[0]).toEqual([
      "flows",
      "detail.html",
    ])

    const fakeFile = (name: string): FileSystemFileHandleLike => ({
      name,
      getFile: async () => new File(["<html></html>"], name),
      createWritable: async () => ({ write: async () => {}, close: async () => {} }),
    })

    const subDir: FileSystemDirectoryHandleLike = {
      name: "flows",
      getDirectoryHandle: async () => {
        throw new Error("not found")
      },
      getFileHandle: async (name) => {
        if (name === "detail.html") return fakeFile("detail.html")
        throw new Error("not found")
      },
    }

    const rootDir: FileSystemDirectoryHandleLike = {
      name: "proto",
      getDirectoryHandle: async (name) => {
        if (name === "flows") return subDir
        throw new Error("not found")
      },
      getFileHandle: async (name) => {
        if (name === "index.html") return fakeFile("index.html")
        throw new Error("not found")
      },
    }

    expect((await resolveFileHandleInDirectory(rootDir, "/"))?.name).toBe("index.html")
    expect((await resolveFileHandleInDirectory(rootDir, "/flows/detail.html"))?.name).toBe(
      "detail.html"
    )
    expect(
      (await resolveFileHandleInDirectory(rootDir, "/Users/m/proto/flows/detail.html"))?.name
    ).toBe("detail.html")
    expect(await resolveFileHandleInDirectory(rootDir, "/missing.html")).toBeNull()
  })

  test("formats Markdown export with numbered headings and selectors", () => {
    const store: ReviewStore = {
      version: 1,
      nextNumber: 2,
      updatedAt: "2026-12-15T19:00:00.000Z",
      threads: [
        {
          id: "t_1",
          number: 1,
          kind: "element",
          status: "open",
          selector: "#hero-cta",
          anchorId: "hero-cta",
          tag: "#hero-cta",
          quote: "Start",
          offset: { x: 0.5, y: 0.5 },
          page: { x: 10, y: 20 },
          rect: null,
          messages: [{ author: "reviewer", at: "", text: "Tighter padding" }],
        },
      ],
    }
    const md = formatMarkdownExport(store, "Demo", "demo.html")
    expect(md).toContain("## #1 [open] — `#hero-cta` · anchor `hero-cta`")
    expect(md).toContain('- **reviewer:** Tighter padding')
  })
})

describe("localtoolbar interactions", () => {
  test("counts sticker numbers upward and preserves nextNumber after deletion", async () => {
    document.body.innerHTML = `
      <main>
        <button id="cta" data-localtoolbar-id="cta">Save draft</button>
      </main>
    `
    const cta = document.getElementById("cta")!
    cta.getBoundingClientRect = () =>
      ({
        left: 100,
        top: 80,
        right: 220,
        bottom: 120,
        width: 120,
        height: 40,
        x: 100,
        y: 80,
        toJSON: () => {},
      }) as DOMRect
    document.elementsFromPoint = () => [cta]

    handle = mountLocalToolbar({ defaultExpanded: true, shadow: false })
    await tick()

    const placeComment = async (text: string, x: number, y: number) => {
      handle!.setCommenting(true)
      const capture = handle!.root.querySelector<HTMLElement>(".lt-capture")!
      capture.dispatchEvent(
        new MouseEvent("pointerdown", {
          button: 0,
          clientX: x,
          clientY: y,
          bubbles: true,
        })
      )
      capture.dispatchEvent(
        new MouseEvent("pointerup", {
          button: 0,
          clientX: x,
          clientY: y,
          bubbles: true,
        })
      )
      await tick()
      const textarea = handle!.root.querySelector<HTMLTextAreaElement>("textarea")!
      textarea.value = text
      textarea.dispatchEvent(new Event("input", { bubbles: true }))
      const form = handle!.root.querySelector<HTMLFormElement>("form")!
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
      await tick()
    }

    await placeComment("First note", 140, 100)
    await placeComment("Second note", 160, 105)

    const pins = Array.from(handle.root.querySelectorAll(".lt-pin")).map(
      (el) => el.textContent
    )
    expect(pins).toEqual(["1", "2"])

    handle.openThread("t_2")
    await tick()
    const deleteBtn = handle.root.querySelector<HTMLButtonElement>(
      '[data-lt="delete-btn"] button'
    )!
    deleteBtn.click()
    await tick()

    await placeComment("Third note", 180, 110)

    const embedded = readEmbeddedStore(document)
    expect(embedded.threads.map((t) => t.number)).toEqual([1, 3])
    expect(embedded.nextNumber).toBe(4)
  })

  test("drag-to-select area in comment mode creates a green area sticker", async () => {
    document.body.innerHTML = `<main><div id="panel">Panel</div></main>`
    handle = mountLocalToolbar({ defaultExpanded: true, shadow: false })
    await tick()

    handle.setCommenting(true)
    const capture = handle.root.querySelector<HTMLElement>(".lt-capture")!
    capture.dispatchEvent(
      new MouseEvent("pointerdown", {
        button: 0,
        clientX: 40,
        clientY: 50,
        bubbles: true,
      })
    )
    capture.dispatchEvent(
      new MouseEvent("pointermove", {
        button: 0,
        clientX: 160,
        clientY: 130,
        bubbles: true,
      })
    )
    capture.dispatchEvent(
      new MouseEvent("pointerup", {
        button: 0,
        clientX: 160,
        clientY: 130,
        bubbles: true,
      })
    )
    await tick()

    const textarea = handle.root.querySelector<HTMLTextAreaElement>("textarea")!
    textarea.value = "Group these sidebar items tighter"
    const form = handle.root.querySelector<HTMLFormElement>("form")!
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
    await tick()

    const store = handle.getStore()
    expect(store.threads).toHaveLength(1)
    expect(store.threads[0].kind).toBe("area")
    expect(store.threads[0].rect).toEqual({ x: 40, y: 50, width: 120, height: 80 })
  })

  test("dragging from the collapsed bubble drops a comment sticker and opens the composer", async () => {
    document.body.innerHTML = `<main><section id="hero" data-localtoolbar-id="hero-card">Hero</section></main>`
    const hero = document.getElementById("hero")!
    hero.getBoundingClientRect = () =>
      ({
        left: 20,
        top: 30,
        right: 320,
        bottom: 180,
        width: 300,
        height: 150,
        x: 20,
        y: 30,
        toJSON: () => {},
      }) as DOMRect
    document.elementsFromPoint = () => [hero]

    handle = mountLocalToolbar({ defaultExpanded: false, shadow: true })
    await tick()

    const bubbleBtn = handle.root.querySelector<HTMLButtonElement>(".lt-bubble-btn")!
    bubbleBtn.dispatchEvent(
      new MouseEvent("pointerdown", { button: 0, clientX: 500, clientY: 500, bubbles: true })
    )
    bubbleBtn.dispatchEvent(
      new MouseEvent("pointermove", { button: 0, clientX: 170, clientY: 105, bubbles: true })
    )
    bubbleBtn.dispatchEvent(
      new MouseEvent("pointerup", { button: 0, clientX: 170, clientY: 105, bubbles: true })
    )
    await tick()

    // Regression: Resolve and Delete thread actions must stay hidden on a new draft.
    const threadActions = handle.root.querySelector<HTMLElement>('[data-lt="thread-actions"]')!
    expect(threadActions.hidden).toBe(true)
    expect(LOCALTOOLBAR_STYLES).toContain("[hidden] {\n  display: none !important;\n}")

    const textarea = handle.root.querySelector<HTMLTextAreaElement>("textarea")!
    textarea.value = "Dragged right onto hero card"
    const form = handle.root.querySelector<HTMLFormElement>("form")!
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
    await tick()

    const store = handle.getStore()
    expect(store.threads).toHaveLength(1)
    expect(store.threads[0].number).toBe(1)
    expect(store.threads[0].anchorId).toBe("hero-card")
    expect(store.threads[0].messages[0].text).toBe("Dragged right onto hero card")
  })

  test("Save/Permissions popover shows live permission status and authorizes a folder across files", async () => {
    let writtenHtml = ""
    const mockFileHandle: FileSystemFileHandleLike = {
      name: "index.html",
      getFile: async () =>
        ({
          text: async () => "<!DOCTYPE html><html><body></body></html>",
        }) as unknown as File,
      createWritable: async () => ({
        write: async (data: string) => {
          writtenHtml = data
        },
        close: async () => {},
      }),
      queryPermission: async () => "granted",
    }
    const mockDirHandle: FileSystemDirectoryHandleLike = {
      name: "proto",
      getDirectoryHandle: async () => {
        throw new Error("not found")
      },
      getFileHandle: async (name) => {
        if (name === "index.html") return mockFileHandle
        throw new Error("not found")
      },
      queryPermission: async () => "granted",
      requestPermission: async () => "granted",
    }

    const win = window as unknown as {
      showDirectoryPicker?: () => Promise<FileSystemDirectoryHandleLike>
    }
    const prevPicker = win.showDirectoryPicker
    win.showDirectoryPicker = async () => mockDirHandle

    try {
      handle = mountLocalToolbar({ defaultExpanded: true, shadow: false })
      await tick()

      // Before authorization, amber indicator is visible and green dot is hidden
      const linkedDot = handle.root.querySelector<HTMLElement>(".lt-linked-dot")!
      const dirtyDot = handle.root.querySelector<HTMLElement>(".lt-dirty-dot")!
      expect(linkedDot.hidden).toBe(true)
      expect(dirtyDot.hidden).toBe(false)

      // Open Save/Permissions popover
      const saveBtn = handle.root.querySelector<HTMLButtonElement>('[data-lt="save-btn"]')!
      saveBtn.click()
      await tick()

      const badge = handle.root.querySelector<HTMLElement>('[data-lt="perm-badge"]')!
      const primaryBtn = handle.root.querySelector<HTMLButtonElement>('[data-lt="perm-primary"]')!
      expect(badge.textContent).toBe("Not granted")
      expect(primaryBtn.textContent).toContain("Authorize folder")

      // Click Authorize folder…
      primaryBtn.click()
      await tick()

      expect(linkedDot.hidden).toBe(false)
      expect(dirtyDot.hidden).toBe(true)
      expect(writtenHtml).toContain('id="localtoolbar-comments"')

      // Re-open popover and confirm live status shows Granted
      saveBtn.click()
      await tick()
      expect(badge.textContent).toBe("Granted")

      // With data-root, http://localhost popover exposes path + Copy path & authorize folder…
      handle.destroy()
      handle = mountLocalToolbar({
        defaultExpanded: true,
        shadow: false,
        rootPath: "/tmp/my-prototype",
      })
      await tick()
      handle.root.querySelector<HTMLButtonElement>('[data-lt="save-btn"]')!.click()
      await tick()
      expect(handle.root.querySelector<HTMLElement>('[data-lt="perm-path-row"]')!.hidden).toBe(false)
      expect(handle.root.querySelector<HTMLElement>('[data-lt="perm-path"]')!.textContent).toBe(
        "/tmp/my-prototype"
      )
      expect(
        handle.root.querySelector<HTMLButtonElement>('[data-lt="perm-primary"]')!.textContent
      ).toContain("Copy path & authorize folder")
    } finally {
      if (prevPicker) {
        win.showDirectoryPicker = prevPicker
      } else {
        delete win.showDirectoryPicker
      }
    }
  })

  test("Hide button and Cmd+. / Ctrl+. hide dock + pins completely and restore cleanly", async () => {
    document.body.innerHTML = `
      <script type="application/json" id="localtoolbar-comments">
        {
          "version": 1,
          "nextNumber": 2,
          "updatedAt": "2026-12-15T19:00:00.000Z",
          "threads": [
            {
              "id": "t_1",
              "number": 1,
              "kind": "point",
              "status": "open",
              "selector": null,
              "anchorId": null,
              "tag": "screen",
              "quote": null,
              "offset": null,
              "page": { "x": 120, "y": 90 },
              "rect": null,
              "messages": [{ "author": "reviewer", "at": "2026-12-15T19:00:00.000Z", "text": "Hide me" }]
            }
          ]
        }
      </script>
    `
    handle = mountLocalToolbar({ defaultExpanded: true, shadow: false })
    await tick()

    const dock = handle.root.querySelector<HTMLElement>(".lt-dock")!
    const pins = handle.root.querySelector<HTMLElement>(".lt-pins")!
    const hideBtn = handle.root.querySelector<HTMLButtonElement>('[data-lt="hide-btn"]')!

    expect(dock.hidden).toBe(false)
    expect(pins.hidden).toBe(false)
    expect(handle.isHidden()).toBe(false)

    // Clicking Hide toolbar completely hides both dock and pins and cancels commenting
    handle.setCommenting(true)
    hideBtn.click()
    await tick()

    expect(handle.isHidden()).toBe(true)
    expect(dock.hidden).toBe(true)
    expect(pins.hidden).toBe(true)
    expect(document.documentElement.hasAttribute("data-localtoolbar-commenting")).toBe(false)

    // Pressing C while hidden does not enter comment mode
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "c", bubbles: true }))
    await tick()
    expect(document.documentElement.hasAttribute("data-localtoolbar-commenting")).toBe(false)

    // Pressing Cmd+. restores dock and pins
    window.dispatchEvent(new KeyboardEvent("keydown", { key: ".", metaKey: true, bubbles: true }))
    await tick()
    expect(handle.isHidden()).toBe(false)
    expect(dock.hidden).toBe(false)
    expect(pins.hidden).toBe(false)

    // Pressing Ctrl+. hides again
    window.dispatchEvent(new KeyboardEvent("keydown", { key: ".", ctrlKey: true, bubbles: true }))
    await tick()
    expect(handle.isHidden()).toBe(true)
    expect(dock.hidden).toBe(true)
    expect(pins.hidden).toBe(true)
  })

  test("agent bridge sees every localtoolbar control with a unique name and gates destructive actions", async () => {
    let approve = false
    const agent = createAgent({ allow: (step) => !step.confirm || approve })

    document.body.innerHTML = `
      <script type="application/json" id="localtoolbar-comments">
        {
          "version": 1,
          "nextNumber": 2,
          "updatedAt": "2026-12-15T19:00:00.000Z",
          "threads": [
            {
              "id": "t_1",
              "number": 1,
              "kind": "point",
              "status": "open",
              "selector": null,
              "anchorId": null,
              "tag": "screen",
              "quote": null,
              "offset": null,
              "page": { "x": 120, "y": 90 },
              "rect": null,
              "messages": [{ "author": "reviewer", "at": "2026-12-15T19:00:00.000Z", "text": "Check spacing" }]
            }
          ]
        }
      </script>
    `
    handle = mountLocalToolbar({ defaultExpanded: true, shadow: false })
    await tick()

    const components = agent
      .snapshot()
      .filter((entry) => !entry.offPage && entry.component !== "more")

    for (const entry of components) {
      expect(
        entry.label,
        `${entry.component} ${entry.ref} has no accessible name`
      ).toBeTruthy()
    }

    const labels = components.map((entry) => entry.label)
    for (const expected of [
      "Toggle comment mode",
      "Show comment pins",
      "Comment",
    ]) {
      expect(labels, `Missing ${expected}`).toContain(expected)
    }

    expect(
      handle.root.querySelector<HTMLButtonElement>('[data-lt="collapse-btn"]')?.getAttribute("aria-label")
    ).toBe("Collapse toolbar to bubble")
    expect(
      handle.root.querySelector<HTMLButtonElement>('[data-lt="hide-btn"]')?.getAttribute("aria-label")
    ).toBe("Hide toolbar completely")

    const toggleResult = await agent.act({
      steps: [{ ref: "Toggle comment mode", action: "toggle" }],
    })
    expect(toggleResult.ok, toggleResult.error?.message).toBe(true)

    handle.openThread("t_1")
    await tick()

    const deleteStep = {
      steps: [{ ref: "Delete comment thread", action: "press" }],
    }
    expect((await agent.act(deleteStep)).ok).toBe(false)
    expect(handle.getStore().threads).toHaveLength(1)

    approve = true
    expect((await agent.act(deleteStep)).ok).toBe(true)
    expect(handle.getStore().threads).toHaveLength(0)
  })

  test("defaults to generic reviewer/placeholder and honors data-author / data-placeholder / data-root on script tag", async () => {
    document.body.innerHTML = `
      <script id="localtoolbar" data-author="alex" data-placeholder="Leave review note…" data-root="/tmp/demo-folder"></script>
      <script type="application/json" id="localtoolbar-comments">
        {
          "version": 1,
          "nextNumber": 2,
          "updatedAt": "2026-12-15T19:00:00.000Z",
          "threads": [
            {
              "id": "t_1",
              "number": 1,
              "kind": "point",
              "status": "needs-check",
              "selector": null,
              "anchorId": null,
              "tag": "screen",
              "quote": null,
              "offset": null,
              "page": { "x": 120, "y": 90 },
              "rect": null,
              "messages": [
                { "author": "alex", "at": "2026-12-15T19:00:00.000Z", "text": "Tighten spacing" },
                { "author": "agent", "at": "2026-12-15T19:01:00.000Z", "text": "Tightened to 12px" }
              ]
            }
          ]
        }
      </script>
    `
    const parsed = readScriptOptions(document)
    expect(parsed).toEqual({
      author: "alex",
      placeholder: "Leave review note…",
      rootPath: "/tmp/demo-folder",
    })

    handle = mountLocalToolbar({ ...parsed, defaultExpanded: true, shadow: false })
    await tick()
    const textarea = handle.root.querySelector<HTMLTextAreaElement>("textarea")!
    expect(textarea.placeholder).toBe("Leave review note…")
    expect(handle.host.tagName.toLowerCase()).toBe("localtoolbar-root")

    handle.openThread("t_1")
    await tick()
    const msgs = Array.from(handle.root.querySelectorAll<HTMLElement>(".lt-msg"))
    expect(msgs.map((el) => el.dataset.role)).toEqual(["reviewer", "reply"])

    // Verify zero-config defaults
    handle.destroy()
    document.body.innerHTML = ""
    handle = mountLocalToolbar({ defaultExpanded: true, shadow: false })
    await tick()
    const defaultTextarea = handle.root.querySelector<HTMLTextAreaElement>("textarea")!
    expect(defaultTextarea.placeholder).toBe("Add feedback…")
  })
})
