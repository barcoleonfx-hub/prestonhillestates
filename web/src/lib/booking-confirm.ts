import 'server-only'
import { and, desc, eq, like } from 'drizzle-orm'
import { db, ready } from '@/db/client'
import { agentActions, contacts, enquiries, properties } from '@/db/schema'
import type { ApptRow } from './appointments'
import { bookingEmail } from './followup-rules'
import { viewingBookingEmail } from './viewing-rules'
import { bookingWhatsApp, greetName, otherBookingEmail, textToHtml } from './booking-confirm-rules'
import { enquirySide } from './enquiry-labels'
import { followupSettings } from './followups'
import { toE164 } from './lead-rules'
import { knownBase, oneClickUrl, unsubscribeUrl } from './property-email-data'
import { fmtWhen } from './time'
import { waBlocked } from './whatsapp'

// Letting the client know their visit is booked, from the appointment page: by email (from the office mailbox) or
// WhatsApp (opened on the phone or computer), and where things stand, including the agent's automatic email.

const HOUR = 3600e3
const stamp = (iso: string) => new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' })

export type ConfirmState = { tone: 'ok' | 'warn' | 'info'; text: string; link?: { href: string; label: string } }
export type ConfirmDraft = {
  name: string
  to: string | null
  emailBlocked: string | null
  e164: string | null
  waBlocked: string | null
  subject: string
  text: string
  whatsapp: string
  state: ConfirmState
  enquiryId: string | null
  contactId: string | null
  propertyId: string | null
}

/** Who they are, and how to reach them: the booking's own details first, then the enquiry's and the contact's. */
export async function bookingPeople(a: ApptRow) {
  await ready()
  const e = a.enquiryId ? await db.query.enquiries.findFirst({ where: eq(enquiries.id, a.enquiryId) }) : null
  const contactId = a.contactId ?? e?.contactId ?? null
  const c = contactId ? await db.query.contacts.findFirst({ where: eq(contacts.id, contactId) }) : null
  const p = a.propertyId ? await db.query.properties.findFirst({ where: eq(properties.id, a.propertyId) }) : null
  const name = (a.contactName || e?.name || c?.name || '').trim()
  const to = (a.contactEmail || e?.email || c?.email || '').trim() || null
  const e164 = toE164(a.contactPhone) ?? c?.phoneE164 ?? toE164(e?.phone ?? c?.phone)
  const letting = e ? enquirySide(e, p?.channel ?? null, c?.roles) === 'lettings' : p?.channel === 'let'
  return { e, c, p, name, to, e164, letting }
}

/** The email and the WhatsApp message, ready to edit, and whether the client has been told yet. */
export async function confirmationFor(a: ApptRow, me: { name: string }): Promise<ConfirmDraft> {
  const { e, c, name, to, e164, letting } = await bookingPeople(a)
  const base = await knownBase()
  const facts = { kind: a.kind, first: greetName(name), when: fmtWhen(a.startsAt), address: a.location, staff: a.staffName, me: me.name, letting }
  const unsub = c ? unsubscribeUrl(base, c.id) : null
  const m = a.kind === 'viewing'
    ? viewingBookingEmail('confirm', { first: facts.first, when: facts.when, address: a.location || 'to be confirmed', staff: a.staffName, me: me.name, unsubscribeUrl: unsub })
    : a.kind === 'valuation'
      ? bookingEmail('confirm', { first: facts.first, when: facts.when, address: a.location || null, staff: a.staffName, letting, me: me.name, unsubscribeUrl: unsub })
      : otherBookingEmail({ ...facts, unsubscribeUrl: unsub })

  const emailBlocked = c?.doNotContact ? 'They asked not to be contacted.' : !to ? 'There’s no email address for them. Add one with “Change time or person”.' : null
  const wBlocked = waBlocked({ e164, doNotContact: c?.doNotContact, stoppedAt: c?.whatsappStoppedAt })

  return {
    name, to, emailBlocked, e164, waBlocked: wBlocked, subject: m.subject, text: m.text, whatsapp: bookingWhatsApp(facts),
    state: await stateOf(a, { hasEnquiry: !!e, to, letting, name: e?.name ?? name }),
    enquiryId: e?.id ?? null, contactId: c?.id ?? null, propertyId: a.propertyId,
  }
}

/** Has the client been told, and if not, will the agent email them by itself? */
async function stateOf(a: ApptRow, o: { hasEnquiry: boolean; to: string | null; letting: boolean; name: string }): Promise<ConfirmState> {
  const at = a.clientConfirmedAt
  if (at && a.clientConfirmedVia === 'email') return { tone: 'ok', text: `Confirmation emailed ${stamp(at)}.` }
  if (at && a.clientConfirmedVia === 'whatsapp') return { tone: 'ok', text: `Confirmation sent on WhatsApp ${stamp(at)}.` }
  if (at && a.clientConfirmedVia === 'auto') return { tone: 'ok', text: `The ${a.kind === 'viewing' ? 'Viewing' : 'Valuation'} agent emailed the confirmation ${stamp(at)}.` }
  if (at && a.clientConfirmedVia === 'held' && a.enquiryId) {
    const [h] = await db.select({ status: agentActions.status }).from(agentActions)
      .where(and(eq(agentActions.enquiryId, a.enquiryId), like(agentActions.title, 'Booking confirmation to %'))).orderBy(desc(agentActions.createdAt)).limit(1)
    if (h?.status === 'held') return { tone: 'warn', text: 'The automatic confirmation email is waiting for approval. Approve it, or reject it there and send your own here.', link: { href: '/admin/agents#approve', label: 'Review it' } }
    if (h?.status === 'done') return { tone: 'ok', text: 'The confirmation email was approved and sent.' }
  }
  const auto = !at && (a.kind === 'viewing' || a.kind === 'valuation') && o.hasEnquiry && !!o.to && !(a.kind === 'viewing' && (o.letting || !a.location))
    && new Date(a.startsAt).getTime() >= Date.now() + 2 * HOUR && new Date(a.createdAt).getTime() >= Date.now() - 48 * HOUR
    && (await followupSettings()).on
  if (auto) return { tone: 'info', text: `Not sent yet. If you don’t, the ${a.kind === 'viewing' ? 'Viewing' : 'Valuation'} agent emails a confirmation in the next few minutes (from 9am if it’s evening or Sunday).` }
  return { tone: 'warn', text: 'They haven’t been sent a confirmation. Send one by email or WhatsApp.' }
}

/** The headers that let them unsubscribe in one click (for a known contact). */
export async function unsubscribeHeaders(contactId: string | null, mailbox: string): Promise<Record<string, string>> {
  if (!contactId) return {}
  const base = await knownBase()
  return { 'List-Unsubscribe': `<${oneClickUrl(base, contactId)}>, <mailto:${mailbox}?subject=Unsubscribe>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
}

export { textToHtml }
