import { mkdir, rename, stat } from 'node:fs/promises'
import { Readable } from 'node:stream'
import path from 'node:path'
import sharp from 'sharp'
import { and, eq } from 'drizzle-orm'
import { db, ready } from '@/db/client'
import { media } from '@/db/schema'
import { isLocalStorage, localPath, readLocal } from '@/lib/storage'
import { parseMediaPath, pickWidth } from '@/lib/media-size'

export const dynamic = 'force-dynamic'

/**
 * Serves locally stored uploads. Photos (and image floorplans and EPC graphs) go out resized, made once and kept on the
 * disk: at most 1920 pixels wide, or the width in the path (/media/w800/<key>). /media/original/<key> gives the file
 * exactly as uploaded. (?w= and ?original=1 still work.)
 * Everything else supports byte ranges so videos can seek.
 */
export async function GET(req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  if (!isLocalStorage()) return new Response('Not found', { status: 404 })
  const { key: parts } = await ctx.params
  const asked = parseMediaPath(parts)
  const key = asked.key
  await ready()
  const m = await db.query.media.findFirst({ where: and(eq(media.storageKey, key), eq(media.status, 'ready')) })
  if (!m) return new Response('Not found', { status: 404 })

  let size: number
  try {
    localPath(key)
    size = (await stat(localPath(key))).size
  } catch {
    return new Response('Not found', { status: 404 })
  }

  // Pictures: a resized copy, much smaller than a phone photo.
  const url = new URL(req.url)
  if (/^image\/(jpeg|png|webp)$/.test(m.contentType) && !asked.original && !url.searchParams.has('original')) {
    const sizedFile = await resized(key, m.contentType, asked.width ?? pickWidth(Number(url.searchParams.get('w')) || null)).catch((e) => { console.error('resize', key, e); return null })
    if (sizedFile) {
      return new Response(Readable.toWeb(readLocal(sizedFile.key)) as ReadableStream, {
        headers: { 'Content-Type': sizedFile.type, 'Content-Length': String(sizedFile.size), 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' },
      })
    }
  }

  const headers: Record<string, string> = {
    'Content-Type': m.contentType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  }
  const range = req.headers.get('range')
  const match = range && /^bytes=(\d*)-(\d*)$/.exec(range)
  if (match) {
    let start = match[1] ? Number(match[1]) : NaN
    let end = match[2] ? Number(match[2]) : size - 1
    if (Number.isNaN(start)) { start = Math.max(size - end, 0); end = size - 1 }
    end = Math.min(end, size - 1)
    if (start > end || start >= size) {
      return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } })
    }
    const stream = Readable.toWeb(readLocal(key, { start, end })) as ReadableStream
    return new Response(stream, {
      status: 206,
      headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1) },
    })
  }
  const stream = Readable.toWeb(readLocal(key)) as ReadableStream
  return new Response(stream, { headers: { ...headers, 'Content-Length': String(size) } })
}

/**
 * The picture at this width, made the first time it's asked for and kept under .sized/ on the disk. Photos become
 * JPEGs; PNGs (floorplans, EPC graphs) stay PNGs so lines and text stay crisp. Uses the original if that's smaller.
 */
async function resized(key: string, type: string, width: number): Promise<{ key: string; type: string; size: number } | null> {
  const png = type === 'image/png'
  const out = `.sized/${width}/${key}.${png ? 'png' : 'jpg'}`
  const dest = localPath(out)
  const have = await stat(dest).then((s) => s.size).catch(() => null)
  if (have == null) {
    await mkdir(path.dirname(dest), { recursive: true })
    const tmp = `${dest}.${process.pid}.${Date.now()}.tmp`
    const img = sharp(localPath(key), { failOn: 'none' }).rotate().resize({ width, withoutEnlargement: true })
    await (png ? img.png({ compressionLevel: 9, palette: true }) : img.flatten({ background: '#ffffff' }).jpeg({ quality: 80, mozjpeg: true, progressive: true })).toFile(tmp)
    await rename(tmp, dest)
  }
  const size = have ?? (await stat(dest)).size
  const original = (await stat(localPath(key))).size
  if (size >= original && type !== 'image/webp') return null // already small: the original is fine
  return { key: out, type: png ? 'image/png' : 'image/jpeg', size }
}
