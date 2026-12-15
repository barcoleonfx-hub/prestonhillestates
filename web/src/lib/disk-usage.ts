import 'server-only'
import { readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { and, desc, eq, sql } from 'drizzle-orm'
import { db, ready } from '@/db/client'
import { media, properties } from '@/db/schema'
import { localPath } from './storage'

// What's on the server's disk: photos, videos and brochures (from the media records), the resized copies of photos,
// the database and saved emails. For the "Storage" panel on Website stats.

const KIND: Record<string, string> = { photo: 'Photos (originals)', video: 'Video tours', brochure: 'Brochures', floorplan: 'Floorplans', epc: 'EPC graphs' }

async function folderSize(dir: string): Promise<number> {
  try {
    const names = await readdir(dir, { recursive: true })
    let total = 0
    for (const n of names) total += await stat(path.join(dir, n)).then((s) => (s.isFile() ? s.size : 0)).catch(() => 0)
    return total
  } catch { return 0 }
}

export async function diskUsage() {
  await ready()
  const byKind = await db.select({ kind: media.kind, files: sql<number>`COUNT(*)`, bytes: sql<number>`COALESCE(SUM(${media.sizeBytes}), 0)` })
    .from(media).where(eq(media.status, 'ready')).groupBy(media.kind)
  const biggest = await db.select({ name: media.originalName, kind: media.kind, bytes: media.sizeBytes, propertyId: media.propertyId, ref: properties.ref })
    .from(media).leftJoin(properties, eq(media.propertyId, properties.id)).where(and(eq(media.status, 'ready'), sql`${media.sizeBytes} IS NOT NULL`))
    .orderBy(desc(media.sizeBytes)).limit(6)
  const dbFile = (process.env.DATABASE_URL ?? '').replace(/^file:/, '')
  const dbBytes = dbFile && !dbFile.includes('://')
    ? (await Promise.all(['', '-wal', '-shm'].map((x) => stat(dbFile + x).then((s) => s.size).catch(() => 0)))).reduce((a, b) => a + b, 0)
    : 0
  let resized = 0
  try { resized = await folderSize(path.dirname(localPath('.sized/x'))) } catch { /* no copies yet */ }
  const outbox = await folderSize(path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.OUTBOX_DIR || 'data/outbox'))
  const rows = [
    ...byKind.map((k) => ({ label: KIND[k.kind] ?? k.kind, files: Number(k.files), bytes: Number(k.bytes) })),
    { label: 'Resized copies of photos', files: null, bytes: resized },
    { label: 'Database (contacts, enquiries, emails…)', files: null, bytes: dbBytes },
    { label: 'Saved copies of emails', files: null, bytes: outbox },
  ].filter((r) => r.bytes > 0).sort((a, b) => b.bytes - a.bytes)
  return { rows, total: rows.reduce((a, r) => a + r.bytes, 0), biggest: biggest.map((b) => ({ ...b, bytes: Number(b.bytes ?? 0), kind: KIND[b.kind] ?? b.kind })) }
}

export const sizeLabel = (b: number) => b >= 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(1)} GB` : b >= 1024 ** 2 ? `${(b / 1024 ** 2).toFixed(b >= 100 * 1024 ** 2 ? 0 : 1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`
