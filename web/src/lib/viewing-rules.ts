// The Viewing agent's rules: the emails (the invitation to pick a viewing time, the confirmation and the reminder),
// the times a buyer can pick from, and how their answers read. Kept free of server code so it's easy to test.

export type ViewingEmail = { subject: string; text: string; html: string }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const linkify = (s: string) => esc(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#A47B1D">$1</a>')
const SIGN = (me: string) => [me || 'The team', 'Preston Hill Estates', '271 Preston Road, Harrow HA3 0PS · 020 8904 9005']
const stopLine = (url: string | null) => (url ? `Don’t want emails from us? Reply “stop”, or use this link: ${url}` : 'Don’t want emails from us? Just reply “stop”.')
const wrap = (inner: string) => `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#222;max-width:600px">${inner}</div>`

/** The home in an email: photo, price and where it is (never the door number), and a link to it. */
function homeCard(h: { label: string; price: string; photo: string | null; url: string }): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border:1px solid #E7E3D6;border-radius:12px;overflow:hidden;margin:18px 0;border-collapse:separate">`
    + (h.photo ? `<tr><td><a href="${esc(h.url)}"><img src="${esc(h.photo)}" alt="" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0"></a></td></tr>` : '')
    + `<tr><td style="padding:14px 18px"><div style="font-family:Georgia,serif;font-size:20px;color:#23211A">${esc(h.price)}</div><div style="color:#59554A;margin-top:2px">${esc(h.label)}</div>`
    + `<div style="margin-top:8px"><a href="${esc(h.url)}" style="color:#A47B1D;font-weight:bold">See the full details</a></div></td></tr></table>`
}
const button = (url: string, label: string) => `<p style="margin:22px 0"><a href="${esc(url)}" style="display:inline-block;background:#C4972F;color:#fff;text-decoration:none;font-weight:bold;padding:13px 26px;border-radius:999px">${esc(label)}</a></p>`

/**
 * Minutes after a buyer asks about one of our homes for sale: thanks, a few questions about their position, and a
 * button to pick a viewing time (staff confirm it before it's booked).
 */
export function viewingInviteEmail(c: { first: string; home: string; price: string; photo: string | null; homeUrl: string; bookUrl: string; me: string; unsubscribeUrl: string | null }): ViewingEmail {
  const hi = c.first ? `Hi ${c.first},` : 'Hello,'
  const subject = `Book a viewing: ${c.home}`
  const intro = `Thank you for your enquiry about ${c.home}. We’d be happy to show you round.`
  const pick = 'Choose a day and time that suits you using the link below. We’ll check with the owner and confirm your viewing by email, usually the same day.'
  const qs = 'So we can help you properly, the booking page also asks a little about your position: whether you’re a first-time buyer, have a home to sell, and whether you’re buying with a mortgage or cash.'
  const call = 'If you’d rather talk, call us on 020 8904 9005.'
  const sign = SIGN(c.me)
  const text = [hi, '', intro, '', pick, '', `Choose a viewing time: ${c.bookUrl}`, '', qs, '', `The details: ${c.homeUrl}`, '', call, '', 'Best wishes,', ...sign, '', stopLine(c.unsubscribeUrl)].join('\n')
  const html = wrap(`<p>${esc(hi)}</p><p>${esc(intro)}</p>${homeCard({ label: c.home, price: c.price, photo: c.photo, url: c.homeUrl })}<p>${esc(pick)}</p>${button(c.bookUrl, 'Choose a viewing time')}<p>${esc(qs)}</p><p>${esc(call)}</p>`
    + `<p>Best wishes,<br>${sign.map(esc).join('<br>')}</p><p style="font-size:12px;color:#888;margin-top:24px">${linkify(stopLine(c.unsubscribeUrl))}</p>`)
  return { subject, text, html }
}

/** Once staff confirm the time (with the full address, now they're coming), and the day before. */
export function viewingBookingEmail(kind: 'confirm' | 'reminder', c: { first: string; when: string; address: string; staff: string; me: string; unsubscribeUrl: string | null }): ViewingEmail {
  const hi = c.first ? `Hi ${c.first},` : 'Hello,'
  const who = c.staff ? c.staff.split(/\s+/)[0] : 'one of the team'
  const subject = kind === 'confirm' ? `Your viewing is booked: ${c.when}` : `See you ${c.when}`
  const body = kind === 'confirm'
    ? [`Your viewing is confirmed for ${c.when}.`, `The address is ${c.address}. ${who} will meet you there.`, 'If you need to change the time, just reply to this email or call us on 020 8904 9005.']
    : [`Just a reminder that your viewing is ${c.when}, at ${c.address}. ${who} will meet you there.`, 'If that time no longer suits, just reply or call us on 020 8904 9005 and we’ll find another.']
  const sign = SIGN(c.me)
  const text = [hi, '', ...body.flatMap((p) => [p, '']), 'Best wishes,', ...sign, '', stopLine(c.unsubscribeUrl)].join('\n')
  const html = wrap(`<p>${esc(hi)}</p>${body.map((p) => `<p>${linkify(p)}</p>`).join('')}<p>Best wishes,<br>${sign.map(esc).join('<br>')}</p><p style="font-size:12px;color:#888;margin-top:24px">${linkify(stopLine(c.unsubscribeUrl))}</p>`)
  return { subject, text, html }
}

/** Staff couldn't do the time they picked: a fresh link to pick another. */
export function viewingOtherTimeEmail(c: { first: string; home: string; when: string; bookUrl: string; note: string; me: string; unsubscribeUrl: string | null }): ViewingEmail {
  const hi = c.first ? `Hi ${c.first},` : 'Hello,'
  const subject = `Your viewing of ${c.home}: please choose another time`
  const body = [`Thank you for choosing a viewing time for ${c.home}. Unfortunately ${c.when} doesn’t work for the owner.`, ...(c.note.trim() ? [c.note.trim()] : []), 'Please choose another day and time here, and we’ll confirm it:']
  const sign = SIGN(c.me)
  const text = [hi, '', ...body.flatMap((p) => [p, '']), c.bookUrl, '', 'Or call us on 020 8904 9005.', '', 'Best wishes,', ...sign, '', stopLine(c.unsubscribeUrl)].join('\n')
  const html = wrap(`<p>${esc(hi)}</p>${body.map((p) => `<p>${esc(p)}</p>`).join('')}${button(c.bookUrl, 'Choose another time')}<p>Or call us on 020 8904 9005.</p><p>Best wishes,<br>${sign.map(esc).join('<br>')}</p><p style="font-size:12px;color:#888;margin-top:24px">${linkify(stopLine(c.unsubscribeUrl))}</p>`)
  return { subject, text, html }
}

// ---------- the times on offer ----------

/**
 * Viewing times inside the branch's opening hours (Monday to Friday 9.00 to 17.30, Saturday 10.00 to 13.00), every
 * half hour, each finished by closing: weekdays 10:00 to 17:00, Saturday 10:00 to 12:30; none on Sunday.
 */
export function viewingTimes(dow: number): string[] {
  if (dow === 0) return []
  const last = dow === 6 ? 12.5 : 17
  const out: string[] = []
  for (let h = 10; h <= last; h += 0.5) out.push(`${String(Math.floor(h)).padStart(2, '0')}:${h % 1 ? '30' : '00'}`)
  return out
}

export type SlotDay = { date: string; label: string; times: string[] }

/**
 * The days and times a buyer can pick: from tomorrow for the next 8 viewing days, without times when the home
 * already has a viewing (half an hour either side).
 */
export function viewingSlots(today: string, taken: (date: string, time: string) => boolean, label: (date: string) => string, days = 8): SlotDay[] {
  const out: SlotDay[] = []
  const add = (d: string, k: number) => { const [y, m, dd] = d.split('-').map(Number); return new Date(Date.UTC(y, m - 1, dd + k)).toISOString().slice(0, 10) }
  for (let i = 1; out.length < days && i <= 14; i++) {
    const date = add(today, i)
    const times = viewingTimes(new Date(`${date}T12:00:00Z`).getUTCDay()).filter((t) => !taken(date, t))
    if (times.length) out.push({ date, label: label(date), times })
  }
  return out
}

// ---------- their answers ----------

export const POSITIONS = [
  { value: 'ftb', label: 'First-time buyer' },
  { value: 'selling', label: 'I have a home to sell' },
  { value: 'sold', label: 'I’ve sold and I’m ready to move' },
  { value: 'renting', label: 'Renting or living with family' },
  { value: 'investor', label: 'Buying to let' },
] as const
export const BUYING = [
  { value: 'mortgage', label: 'With a mortgage' },
  { value: 'cash', label: 'Cash' },
] as const
export const AIP = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'Not yet' },
] as const

export type Answers = { position?: string; buying?: string; aip?: string }
const lab = (list: readonly { value: string; label: string }[], v?: string) => list.find((x) => x.value === v)?.label ?? null

/** "First-time buyer; with a mortgage, agreement in principle: not yet", for staff and the contact record. */
export function answersText(a: Answers): string {
  const pos = lab(POSITIONS, a.position)
  const buying = lab(BUYING, a.buying)
  const aip = a.buying === 'mortgage' ? lab(AIP, a.aip) : null
  return [pos, buying ? `${buying.toLowerCase()}${aip ? `, mortgage agreement in principle: ${aip.toLowerCase()}` : ''}` : null].filter(Boolean).join('; ')
}
