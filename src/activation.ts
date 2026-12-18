export function shouldActivate(
  loc: Pick<Location, "protocol" | "search"> = window.location
): boolean {
  const params = new URLSearchParams(loc.search)
  const flag = params.get("localtoolbar")?.trim().toLowerCase()
  if (flag === "0" || flag === "false") {
    return false
  }
  if (flag === "1" || flag === "true") {
    return true
  }
  const protocol = loc.protocol
  return protocol === "file:" || protocol === "http:" || protocol === "about:"
}
