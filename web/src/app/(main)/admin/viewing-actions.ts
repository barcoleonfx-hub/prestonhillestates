'use server'

import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth'
import { askOtherTime, confirmViewing } from '@/lib/viewing-agent'

/** Staff confirm a buyer's chosen viewing time (after checking with the owner). */
export async function confirmViewingAction(id: string, staffId: string): Promise<{ ok?: boolean; error?: string }> {
  const me = await requireAdmin()
  const r = await confirmViewing(String(id), String(staffId), me.id)
  revalidatePath('/admin', 'layout')
  return r.error ? { error: r.error } : { ok: true }
}

/** Staff can't do that time: the buyer is emailed a link to choose another. */
export async function otherTimeAction(id: string, note: string): Promise<{ ok?: boolean; error?: string }> {
  const me = await requireAdmin()
  const r = await askOtherTime(String(id), String(note ?? ''), { id: me.id, name: me.name })
  revalidatePath('/admin', 'layout')
  return r
}
