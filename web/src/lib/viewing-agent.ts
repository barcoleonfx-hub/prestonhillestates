import 'server-only'
import { randomBytes } from 'node:crypto'
import { and, desc, eq, gte, inArray, lt, ne } from 'drizzle-orm'
import { db, getClient, ready } from '@/db/client'
import { admins, appointments, contacts, enquiries, notifications, properties, viewingRequests } from '@/db/schema'
import { holdForApproval } from './agent-queue'
import { logAction } from './agents'
import { announce } from './appointments'
import { upsertContact } from './contacts'
import { recordOutgoing } from './enquiry-thread'
import { enquirySide, isValuation } from './enquiry-labels'
import { followupSettings } from './followups'
import { leadEvent } from './leads'
import { leadHistory } from './lead-history'
import { mailPaused, noteMailError } from './mail-health'
import { mailboxStatus, sendFromMailbox } from './mailbox'
import { displayAddressFor, getProperty, listPublished, priceLabel, slugFor, type FullProperty } from './properties'
import { knownBase, listingNamedIn, oneClickUrl, unsubscribeUrl } from './property-email-data'
import { senseCheck } from './sense-check'
import { fmtWhen, londonToIso, todayLondon } from './time'
import { now, uid } from './util'
import { answersText, viewingInviteEmail, viewingOtherTimeEmail, viewingSlots, type Answers } from './viewing-rules'
import { quietReason } from './whatsapp'
import { sized } from './media-size'

// The Viewing agent (sales only for now). Minutes after a buyer asks about one of our homes for sale, it emails them
// a link to pick a viewing time and answer a few questions about their position. Their pick comes to staff as an
// alert; staff confirm it (after checking with the owner) or ask for another time. Once confirmed it's in the diary,
// and the booking emails (lib/booked-emails) send the confirmation and the day-before reminder.

const WINDOW_HOURS = 48
const first = (name: string) => (name.trim().split(/\s+/)[0] ?? '').replace(/^(mr|mrs|ms|miss|dr)\.?$/i, '')
const token = () => randomBytes(18).toString('base64url')
const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

/** The home a buyer's enquiry is about: the one it's linked to, or one its text clearly names (portal emails). */
export async function enquiryHome(e: typeof enquiries.$inferSelect): Promise<FullProperty | null> {
  if (e.propertyId) return getProperty(e.propertyId)
  const live = await listPublished({ channel: 'sale' }).catch(() => [])
  const id = live.length ? listingNamedIn(`${e.message ?? ''}\n${e.postcode ?? ''}`, live) : null
  return id ? getProperty(id) : null
}

/** Whether this home can be offered for viewings by the agent: on the website, for sale, still available. */
const viewable = (p: FullProperty | null): boolean => !!p && p.published && p.channel === 'sale' && p.status === 'available'

// ---------- 1. the invitation ----------

export async function runViewingInvites(at = new Date()): Promise<{ sent: number }> {
  const cfg = await followupSettings()
  if (!cfg.on || quietReason(at) || mailPaused(at.getTime())) return { sent: 0 }
  await ready()
  const box = await mailboxStatus().catch(() => null)
  if (!box?.hasPassword) return { sent: 0 }
  const since = new Date(Math.max(at.getTime() - WINDOW_HOURS * 3600e3, Date.parse(cfg.since ?? at.toISOString()))).toISOString()
  const rows = await db.select({ e: enquiries, c: contacts }).from(enquiries).leftJoin(contacts, eq(enquiries.contactId, contacts.id))
    .where(and(gte(enquiries.createdAt, since), inArray(enquiries.status, ['new', 'contacted']))).orderBy(desc(enquiries.createdAt)).limit(40)
  let sent = 0
  for (const { e, c } of rows) {
    if (isValuation(e) || !(e.email?.trim() || c?.email)) continue
    if (mailPaused()) break
    // Once per enquiry, whichever run gets there first.
    const claim = await getClient().execute({ sql: `INSERT OR IGNORE INTO jobs (name, last_run_at) VALUES (?, ?)`, args: [`viewing-invite-${e.id}`, now()] })
    if (claim.rowsAffected !== 1) continue
    const r = await inviteOne(e, c, box.user)
    if (r === 'retry') await getClient().execute({ sql: `DELETE FROM jobs WHERE name = ?`, args: [`viewing-invite-${e.id}`] })
    if (r === 'sent') sent++
  }
  return { sent }
}

async function inviteOne(e: typeof enquiries.$inferSelect, c: typeof contacts.$inferSelect | null, mailbox: string): Promise<'sent' | 'retry' | 'no'> {
  const p = await enquiryHome(e).catch(() => null)
  const named = /^(?:Property|About|Address):\s*(.+)$/im.exec(e.message ?? '')?.[1]?.trim() ?? null
  // Sales only, and only a home we can still show. Each reason is noted once (on the lead and the Agents page), so
  // nobody's left wondering why no email went.
  if (!p) {
    if (enquirySide(e, null, c?.roles) !== 'sales') return 'no'
    await noteOnce(e, 'nohome', `No viewing invitation to ${e.name} yet: couldn’t match the home`, `${named ? `They asked about “${named}”, but that isn’t` : 'The enquiry doesn’t name'} a home that’s for sale on our website. Publish the listing on the website (Properties) and the invitation goes automatically within 48 hours of the enquiry; or reply by hand.`)
    return 'retry' // try again later: the listing may go on the website
  }
  if (enquirySide(e, p.channel, c?.roles) !== 'sales') return 'no'
  if (!viewable(p)) {
    await noteOnce(e, 'unavailable', `No viewing invitation to ${e.name}: the home isn’t available`, `${displayAddressFor(p)} is ${!p.published ? 'not on the website' : p.status.replace(/_/g, ' ')}, so the agent didn’t offer viewings. Reply by hand.`)
    return 'no'
  }
  const to = (e.email?.trim() || c?.email || '').trim()
  const { touches } = await leadHistory(e.id)
  const done = touches.find((t) => t.by === 'staff' && t.channel !== 'letter')
  if (done || c?.doNotContact || c?.marketingOptOut) {
    await logAction({ agent: 'viewing', enquiryId: e.id, kind: 'invite', status: 'skipped', title: `No viewing invitation to ${e.name}: not needed`, detail: done ? `${done.who ?? 'The office'} was already in touch by ${done.channel}.` : 'They asked not to get emails.' })
    return 'no'
  }
  const base = await knownBase()
  const t = token()
  const home = displayAddressFor(p)
  const photo = p.media.find((m) => m.kind === 'photo')?.url ?? null
  const m = viewingInviteEmail({
    first: first(e.name), home, price: priceLabel(p), photo: sized(photo && /^https?:/.test(photo) ? photo : photo ? `${base}${photo}` : null, 1200),
    homeUrl: `${base}/properties/${slugFor(p)}`, bookUrl: `${base}/viewing/${t}`, me: '', unsubscribeUrl: c ? unsubscribeUrl(base, c.id) : null,
  })
  const headers: Record<string, string> = c ? { 'List-Unsubscribe': `<${oneClickUrl(base, c.id)}>, <mailto:${mailbox}?subject=Unsubscribe>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : {}
  const purpose = `The instant reply to a buyer's enquiry about ${home} (for sale, ${priceLabel(p)}): thanks, a few questions about their position, and a link to choose a viewing time that staff will confirm`
  const sc = await senseCheck({ agent: 'viewing', enquiryId: e.id, channel: 'email', to, subject: m.subject, text: m.text, purpose, template: true, listing: { prices: p.price ? [p.price] : [], postcode: p.postcode } })
  if (sc.verdict === 'block') {
    await logAction({ agent: 'viewing', enquiryId: e.id, kind: 'invite', status: 'blocked', title: `Didn’t send the viewing invitation to ${e.name}`, detail: `Blocked: ${sc.summary}.`, checks: sc.checks })
    return 'no'
  }
  // The link works from now, whether the email goes straight away or after approval.
  await db.insert(viewingRequests).values({ id: uid(), enquiryId: e.id, propertyId: p.id, token: t, status: 'invited', invitedAt: now() })
  if (sc.verdict === 'hold') {
    await holdForApproval({ agent: 'viewing', enquiryId: e.id, title: `Viewing invitation to ${e.name}`, summary: sc.summary, checks: sc.checks, payload: { channel: 'email', to, subject: m.subject, text: m.text, html: m.html, headers, purpose, template: true } })
    return 'no'
  }
  const res = await sendFromMailbox({ to: [to], subject: m.subject, text: m.text, html: m.html, by: null, headers })
  if (!res.ok) {
    await db.delete(viewingRequests).where(eq(viewingRequests.token, t))
    if (noteMailError(res.error)) return 'retry'
    await logAction({ agent: 'viewing', enquiryId: e.id, kind: 'invite', status: 'blocked', title: `The viewing invitation to ${e.name} couldn’t be sent`, detail: res.error.slice(0, 300) })
    return 'no'
  }
  // In their conversation, but the lead stays New until a person is in touch (or they pick a time).
  await recordOutgoing(e.id, { messageId: res.messageId, subject: m.subject, body: m.text, by: null, via: 'followup' })
  await logAction({ agent: 'viewing', enquiryId: e.id, kind: 'invite', status: 'done', title: `Sent ${e.name} a link to choose a viewing time`, detail: `${home}: ${sc.summary}.`, checks: sc.checks })
  return 'sent'
}

/** A reason the invitation didn't go, logged once per enquiry and reason. */
async function noteOnce(e: typeof enquiries.$inferSelect, why: string, title: string, detail: string) {
  const first = await getClient().execute({ sql: `INSERT OR IGNORE INTO jobs (name, last_run_at) VALUES (?, ?)`, args: [`viewing-note-${why}-${e.id}`, now()] })
  if (first.rowsAffected === 1) await logAction({ agent: 'viewing', enquiryId: e.id, kind: 'invite', status: 'skipped', title, detail })
}

// ---------- 2. the booking page ----------

export type ViewingPage = {
  status: string; first: string; phone: string | null
  home: { label: string; price: string; photo: string | null; url: string; bedrooms: number | null; type: string | null }
  days: { date: string; label: string; times: string[] }[]
  picked: { when: string } | null
}

/** What the buyer sees at /viewing/<token>; null if the link isn't real. */
export async function viewingPage(t: string): Promise<ViewingPage | null> {
  await ready()
  if (!/^[\w-]{20,40}$/.test(t)) return null
  const r = await db.query.viewingRequests.findFirst({ where: eq(viewingRequests.token, t) })
  if (!r) return null
  const [e, p] = await Promise.all([db.query.enquiries.findFirst({ where: eq(enquiries.id, r.enquiryId) }), getProperty(r.propertyId)])
  if (!e || !p) return null
  const base = await knownBase()
  const today = todayLondon()
  const busy = await busyTimes(p.id, r.id)
  const days = viewable(p) ? viewingSlots(today, (d, time) => { const s = Date.parse(londonToIso(d, time)!); return busy.some(([a, b]) => a < s + 30 * 60e3 && b > s - 30 * 60e3) }, dayLabel) : []
  return {
    status: viewable(p) ? r.status : 'unavailable', first: first(e.name), phone: r.phone ?? e.phone ?? null,
    home: { label: displayAddressFor(p), price: priceLabel(p), photo: p.media.find((m) => m.kind === 'photo')?.url ?? null, url: `${base}/properties/${slugFor(p)}`, bedrooms: p.bedrooms, type: p.propertyType },
    days, picked: r.startsAt ? { when: fmtWhen(r.startsAt) } : null,
  }
}

/** Times this home is already taken: booked viewings, and other buyers' picks waiting for staff. */
async function busyTimes(propertyId: string, exceptId: string): Promise<[number, number][]> {
  const from = new Date().toISOString(), to = new Date(Date.now() + 16 * 864e5).toISOString()
  const [appts, picks] = await Promise.all([
    db.select({ s: appointments.startsAt, d: appointments.durationMin }).from(appointments).where(and(eq(appointments.propertyId, propertyId), eq(appointments.status, 'scheduled'), gte(appointments.startsAt, from), lt(appointments.startsAt, to))),
    db.select({ s: viewingRequests.startsAt }).from(viewingRequests).where(and(eq(viewingRequests.propertyId, propertyId), eq(viewingRequests.status, 'requested'), ne(viewingRequests.id, exceptId))),
  ])
  return [...appts.map((a) => [Date.parse(a.s), Date.parse(a.s) + a.d * 60e3] as [number, number]), ...picks.filter((x) => x.s).map((x) => [Date.parse(x.s!), Date.parse(x.s!) + 30 * 60e3] as [number, number])]
}

/** The buyer picked a time: saved for staff to confirm, with their answers; the office is told. */
export async function requestViewing(t: string, input: { date: string; time: string; answers: Answers; phone: string; note: string }): Promise<{ ok?: boolean; error?: string; when?: string }> {
  await ready()
  const r = await db.query.viewingRequests.findFirst({ where: eq(viewingRequests.token, t) })
  if (!r) return { error: 'This link isn’t working. Please call us on 020 8904 9005.' }
  if (r.status === 'confirmed') return { error: 'Your viewing is already confirmed. To change it, reply to our email or call us on 020 8904 9005.' }
  const page = await viewingPage(t)
  if (!page || page.status === 'unavailable') return { error: 'Sorry, this home isn’t available to view any more. Call us on 020 8904 9005 and we’ll help you find another.' }
  const day = page.days.find((d) => d.date === input.date)
  if (!day || !day.times.includes(input.time)) return { error: 'That time has just gone. Please choose another.' }
  const phone = input.phone.replace(/[^\d+ ]/g, '').trim().slice(0, 20)
  if (phone.replace(/\D/g, '').length < 10) return { error: 'Please add a phone number, so we can reach you about the viewing.' }
  const answers: Answers = { position: input.answers.position?.slice(0, 20), buying: input.answers.buying?.slice(0, 20), aip: input.answers.aip?.slice(0, 20) }
  if (!answers.position || !answers.buying) return { error: 'Please answer the two questions about your position.' }
  const startsAt = londonToIso(input.date, input.time)!
  const note = input.note.trim().slice(0, 500)
  await db.update(viewingRequests).set({ status: 'requested', startsAt, answers: JSON.stringify(answers), phone, note: note || null, requestedAt: now() }).where(eq(viewingRequests.id, r.id))

  // Their details on their record, and the lead is now Engaged (they answered).
  const e = (await db.query.enquiries.findFirst({ where: eq(enquiries.id, r.enquiryId) }))!
  const contactId = e.contactId ?? await upsertContact({ name: e.name, phone, email: e.email, role: 'buyer', source: e.source, by: null, touch: false })
  if (!e.contactId) await db.update(enquiries).set({ contactId }).where(eq(enquiries.id, e.id))
  const said = answersText(answers)
  await db.update(contacts).set({ position: said.slice(0, 80), updatedAt: now() }).where(eq(contacts.id, contactId))
  await db.update(enquiries).set({ handled: false }).where(eq(enquiries.id, e.id))
  await leadEvent(e.id, 'inbound', { detail: 'chose a viewing time online' }).catch(() => {})
  const when = fmtWhen(startsAt)
  await db.insert(notifications).values({
    id: uid(), kind: 'viewing', appointmentId: null, enquiryId: e.id,
    title: `${e.name} wants to view ${page.home.label}: ${when}`,
    body: [said, `Phone ${phone}`, note ? `“${note}”` : null, answers.position === 'selling' ? 'Has a home to sell: offer a valuation.' : null, 'Check with the owner, then confirm it on the enquiry.'].filter(Boolean).join(' · '),
    createdBy: null, createdAt: now(),
  })
  await logAction({ agent: 'viewing', enquiryId: e.id, kind: 'request', status: 'prompted', title: `${e.name} chose ${when} to view ${page.home.label}`, detail: `${said}. Waiting for staff to confirm.` })
  return { ok: true, when }
}

// ---------- 3. staff confirm ----------

export type PendingViewing = { id: string; enquiryId: string; name: string; home: string; when: string; startsAt: string; said: string; phone: string | null; note: string | null; sells: boolean; requestedAt: string }

/** Picks waiting for staff (oldest first), or one enquiry's latest request. */
export async function pendingViewings(enquiryId?: string): Promise<PendingViewing[]> {
  await ready()
  const rows = await db.select({ r: viewingRequests, e: enquiries, p: properties }).from(viewingRequests)
    .innerJoin(enquiries, eq(enquiries.id, viewingRequests.enquiryId)).innerJoin(properties, eq(properties.id, viewingRequests.propertyId))
    .where(enquiryId ? and(eq(viewingRequests.enquiryId, enquiryId), eq(viewingRequests.status, 'requested')) : eq(viewingRequests.status, 'requested'))
    .orderBy(viewingRequests.requestedAt).limit(50)
  return rows.map(({ r, e, p }) => {
    let a: Answers = {}
    try { a = JSON.parse(r.answers ?? '{}') } catch { /* none */ }
    return { id: r.id, enquiryId: e.id, name: e.name, home: displayAddressFor(p), when: fmtWhen(r.startsAt!), startsAt: r.startsAt!, said: answersText(a), phone: r.phone, note: r.note, sells: a.position === 'selling', requestedAt: r.requestedAt ?? r.invitedAt }
  })
}

/** Staff confirm the buyer's time: it goes in the diary (everyone's alerted as usual) and the confirmation email follows. */
export async function confirmViewing(id: string, staffId: string, by: string): Promise<{ ok?: boolean; error?: string; appointmentId?: string }> {
  await ready()
  const r = await db.query.viewingRequests.findFirst({ where: eq(viewingRequests.id, id) })
  if (!r || r.status !== 'requested' || !r.startsAt) return { error: 'This request has already been dealt with.' }
  if (Date.parse(r.startsAt) < Date.now()) return { error: 'That time has passed. Ask them for another time instead.' }
  const staff = await db.query.admins.findFirst({ where: and(eq(admins.id, staffId), eq(admins.active, true)) })
  if (!staff) return { error: 'Choose who will do the viewing.' }
  const e = await db.query.enquiries.findFirst({ where: eq(enquiries.id, r.enquiryId) })
  if (!e) return { error: 'The enquiry no longer exists.' }
  const apptId = uid(), ts = now()
  const reminderDue = Date.parse(r.startsAt) - 30 * 60e3 <= Date.now()
  await db.insert(appointments).values({
    id: apptId, kind: 'viewing', propertyId: r.propertyId, address: null, startsAt: r.startsAt, durationMin: 30, staffId, contactName: e.name, contactPhone: r.phone ?? e.phone, contactEmail: e.email,
    notes: [r.note ? `Their note: ${r.note}` : null, 'Booked by the buyer online, confirmed by staff.'].filter(Boolean).join('\n'), status: 'scheduled', reminderMin: 30, remindedAt: reminderDue ? ts : null,
    enquiryId: e.id, contactId: e.contactId, createdBy: by, createdAt: ts, updatedAt: ts,
  })
  await db.update(viewingRequests).set({ status: 'confirmed', appointmentId: apptId, decidedAt: ts, decidedBy: by }).where(eq(viewingRequests.id, id))
  await db.update(enquiries).set({ handled: true }).where(eq(enquiries.id, e.id))
  await leadEvent(e.id, 'booked', { by }).catch(() => {})
  await announce('booked', apptId, by)
  await logAction({ agent: 'viewing', enquiryId: e.id, kind: 'confirm', status: 'done', title: `Viewing for ${e.name} confirmed: ${fmtWhen(r.startsAt)}`, detail: `In the diary with ${staff.name}. The confirmation email goes automatically, and a reminder the day before.`, by })
  return { ok: true, appointmentId: apptId }
}

/** Staff can't do that time: the buyer gets an email with the link to choose another (the time is freed). */
export async function askOtherTime(id: string, note: string, me: { id: string; name: string }): Promise<{ ok?: boolean; error?: string }> {
  await ready()
  const r = await db.query.viewingRequests.findFirst({ where: eq(viewingRequests.id, id) })
  if (!r || r.status !== 'requested' || !r.startsAt) return { error: 'This request has already been dealt with.' }
  const [e, p] = await Promise.all([db.query.enquiries.findFirst({ where: eq(enquiries.id, r.enquiryId) }), getProperty(r.propertyId)])
  if (!e || !p) return { error: 'The enquiry or the home no longer exists.' }
  const c = e.contactId ? await db.query.contacts.findFirst({ where: eq(contacts.id, e.contactId) }) : null
  const to = (e.email || c?.email || '').trim()
  if (!to) return { error: 'There’s no email address for them: call them instead.' }
  const base = await knownBase()
  const m = viewingOtherTimeEmail({ first: first(e.name), home: displayAddressFor(p), when: fmtWhen(r.startsAt), bookUrl: `${base}/viewing/${r.token}`, note: note.slice(0, 400), me: me.name, unsubscribeUrl: c ? unsubscribeUrl(base, c.id) : null })
  const res = await sendFromMailbox({ to: [to], subject: m.subject, text: m.text, html: m.html, by: me.id })
  if (!res.ok) return { error: res.error }
  await db.update(viewingRequests).set({ status: 'invited', startsAt: null, decidedAt: now(), decidedBy: me.id }).where(eq(viewingRequests.id, id))
  await recordOutgoing(e.id, { messageId: res.messageId, subject: m.subject, body: m.text, by: me.id })
  await leadEvent(e.id, 'outbound', { by: me.id, detail: 'asked them to choose another viewing time' }).catch(() => {})
  return { ok: true }
}

/** Times for the confirm card's "who's going" check: is this person free then? */
export async function staffFree(staffId: string, startsAt: string): Promise<boolean> {
  const s = Date.parse(startsAt)
  const rows = await db.select({ s: appointments.startsAt, d: appointments.durationMin }).from(appointments)
    .where(and(eq(appointments.staffId, staffId), eq(appointments.status, 'scheduled'), gte(appointments.startsAt, new Date(s - 8 * 3600e3).toISOString()), lt(appointments.startsAt, new Date(s + 3600e3).toISOString())))
  return !rows.some((a) => Date.parse(a.s) < s + 30 * 60e3 && Date.parse(a.s) + a.d * 60e3 > s)
}

