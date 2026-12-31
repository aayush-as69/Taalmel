// Keep malformed optional packs local to their lesson. Approved byte digests are
// enforced by the production build before these modules are bundled.
export function unpack(raw, count) {
  try {
    const runs = JSON.parse(raw)
    const entries = Object.entries(runs)
    if (entries.length !== count || Array.isArray(runs)) return null
    for (const [key, frames] of entries) {
      if (!key || !Array.isArray(frames) || frames.length < 1 || frames.length > 64) return null
      for (const f of frames)
        if (
          !f.title ||
          typeof f.title !== 'string' ||
          typeof f.sql !== 'string' ||
          typeof f.state !== 'string' ||
          !Array.isArray(f.edges) ||
          f.edges.some((x) => typeof x !== 'string')
        )
          return null
    }
    return runs
  } catch {
    return null
  }
}
