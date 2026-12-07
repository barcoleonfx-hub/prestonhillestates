'use server'

import { requestViewing } from '@/lib/viewing-agent'

/** The buyer's pick from the booking page (the link's token is the key: no sign-in). */
export async function requestViewingAction(token: string, input: { date: string; time: string; position: string; buying: string; aip: string; phone: string; note: string }) {
  const s = (v: unknown, n: number) => String(v ?? '').slice(0, n)
  return requestViewing(s(token, 60), {
    date: s(input.date, 10), time: s(input.time, 5), phone: s(input.phone, 30), note: s(input.note, 600),
    answers: { position: s(input.position, 20), buying: s(input.buying, 20), aip: s(input.aip, 20) },
  }).catch((): { ok?: boolean; error?: string; when?: string } => ({ error: 'Something went wrong. Please try again, or call us on 020 8904 9005.' }))
}
