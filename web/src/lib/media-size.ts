// Photos are served resized, so a 6 MB phone photo isn't sent to every visitor and every email inbox.
// /media/<key> gives a photo at most 1920 pixels wide; /media/w800/<key> a smaller one; /media/original/<key> the file
// as uploaded. The size is in the path, not a ?query, so caches in front of the site (Render's edge cache) keep each
// size apart. (?w= and ?original=1 still work, for emails sent before the change.)

export const MEDIA_WIDTHS = [400, 800, 1200, 1920] as const
export const DEFAULT_WIDTH = 1920

/** The nearest size we make that's at least as wide as asked (so it stays sharp). */
export function pickWidth(asked: number | null): number {
  if (!asked || !Number.isFinite(asked)) return DEFAULT_WIDTH
  return MEDIA_WIDTHS.find((w) => w >= asked) ?? DEFAULT_WIDTH
}

/**
 * A photo's address at a given width: cards and thumbnails 800 (sharp on phones), emails 1200 (600 wide, sharp on
 * retina screens), staff thumbnails 400. Leaves anything that isn't one of our uploads alone.
 */
export function sized<T extends string | null | undefined>(url: T, w: number): T {
  if (!url || url.includes('?')) return url
  const m = /^(.*?(?:^|\/\/[^/]+))\/media\/(?!w\d+\/|original\/)(.+)$/.exec(url)
  return (m ? `${m[1]}/media/w${pickWidth(w)}/${m[2]}` : url) as T
}

/** Reads the size from a /media path: ['w800', 'properties', …] → 800 and the key. */
export function parseMediaPath(parts: string[]): { key: string; width: number | null; original: boolean } {
  const w = /^w(\d{2,4})$/.exec(parts[0] ?? '')
  if (w) return { key: parts.slice(1).join('/'), width: pickWidth(Number(w[1])), original: false }
  if (parts[0] === 'original') return { key: parts.slice(1).join('/'), width: null, original: true }
  return { key: parts.join('/'), width: null, original: false }
}
