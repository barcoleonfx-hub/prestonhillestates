// Photos are served resized, so a 6 MB phone photo isn't sent to every visitor and every email inbox.
// /media/<key> gives a photo at most 1920 pixels wide; ?w= asks for a smaller one; ?original=1 gives the file as uploaded.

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
  if (!url || !/(^|\/\/[^/]+)\/media\//.test(url) || url.includes('?')) return url
  return `${url}?w=${w}` as T
}
