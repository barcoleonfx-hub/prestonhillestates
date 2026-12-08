// Letting the client know a visit is booked, by hand from the appointment page: the WhatsApp message, how to greet
// them, and the email as HTML once staff have edited its words. Kept free of server code so it's easy to test.

const TITLE = /^(mr|mrs|ms|miss|mx|dr)\.?$/i

/** "Hi Sarah," for Sarah Jones; "Hi Mrs Joshi," for Mrs Joshi or Mrs Vandana Joshi; empty when there's no name. */
export function greetName(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return ''
  if (TITLE.test(parts[0])) {
    if (parts.length < 2) return ''
    const t = parts[0].replace(/\.$/, '')
    return `${t[0].toUpperCase()}${t.slice(1).toLowerCase()} ${parts[parts.length - 1]}`
  }
  return parts[0]
}

export type BookingFacts = {
  kind: string
  /** From greetName: "Sarah" or "Mrs Joshi". */
  first: string
  /** "Tuesday 8 December at 14:00" */
  when: string
  address: string
  /** Who's going (their first name is used). */
  staff: string
  /** Who's sending it. */
  me: string
  letting: boolean
}

/** The WhatsApp message confirming the visit. Short, with the full address (they're coming). */
export function bookingWhatsApp(c: BookingFacts): string {
  const hi = c.first ? `Hi ${c.first},` : 'Hello,'
  const meFirst = c.me.trim().split(/\s+/)[0] || ''
  const intro = meFirst ? `this is ${meFirst} from Preston Hill Estates.` : 'this is Preston Hill Estates.'
  const going = c.staff.trim().split(/\s+/)[0] || 'One of the team'
  const me = going === meFirst
  const meet = me ? 'I’ll meet you there.' : `${going} will meet you there.`
  const where = c.address ? [`📍 ${c.address}`] : []
  const change = 'If you need to change the time, just reply here or call us on 020 8904 9005.'
  if (c.kind === 'valuation') {
    const see = me ? 'I’ll see you there.' : `${going} will see you there.`
    return [`${hi} ${intro} Your ${c.letting ? 'rental ' : ''}valuation is booked for *${c.when}*.`, ...where, `${see} It takes ${c.letting ? 'about half an hour' : '30 to 45 minutes'}, it’s free and there’s no obligation. ${change}`].join('\n\n')
  }
  return [`${hi} ${intro} Your ${c.kind === 'viewing' ? 'viewing' : 'appointment with us'} is confirmed for *${c.when}*.`, ...where, `${meet} ${change}`].join('\n\n')
}

/** For an appointment that isn't a viewing or a valuation visit. */
export function otherBookingEmail(c: BookingFacts & { unsubscribeUrl: string | null }): { subject: string; text: string } {
  const hi = c.first ? `Hi ${c.first},` : 'Hello,'
  const who = c.staff.trim().split(/\s+/)[0] || 'One of the team'
  const body = [`Your appointment with us is confirmed for ${c.when}.`, ...(c.address ? [`The address is ${c.address}. ${who} will meet you there.`] : [`${who} will see you then.`]), 'If you need to change the time, just reply to this email or call us on 020 8904 9005.']
  const stop = c.unsubscribeUrl ? `Don’t want emails from us? Reply “stop”, or use this link: ${c.unsubscribeUrl}` : 'Don’t want emails from us? Just reply “stop”.'
  return { subject: `Your appointment is booked: ${c.when}`, text: [hi, '', ...body.flatMap((p) => [p, '']), 'Best wishes,', c.me || 'The team', 'Preston Hill Estates', '271 Preston Road, Harrow HA3 0PS · 020 8904 9005', '', stop].join('\n') }
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const linkify = (s: string) => esc(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#A47B1D">$1</a>')

/** The email staff edited, as plain text, turned into the same simple HTML the agents send. */
export function textToHtml(text: string): string {
  const paras = text.replace(/\r/g, '').trim().split(/\n{2,}/)
  const last = paras.length - 1
  const body = paras.map((p, i) => {
    const html = p.split('\n').map(linkify).join('<br>')
    return i === last && /^Don’t want emails from us/.test(p) ? `<p style="font-size:12px;color:#888;margin-top:24px">${html}</p>` : `<p>${html}</p>`
  }).join('')
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#222;max-width:600px">${body}</div>`
}
