import 'server-only'
import { fullAddress } from './appointments'
import { eq } from 'drizzle-orm'
import { db, ready } from '@/db/client'
import { contacts, enquiries, type Enquiry } from '@/db/schema'
import { isValuation, sortEnquiry, type SideResult } from './enquiry-labels'
import type { EnquiryEmailContext, EnquiryEmailKind } from './enquiry-email'
import { mailboxStatus } from './mailbox'
import { getProperty, listPublished, type FullProperty } from './properties'
import { emailProperty, knownBase, listingNamedIn, listingOptions } from './property-email-data'
import { googleSummary, reviewsFor } from './reviews-data'
import type { Review } from './reviews'
import { salesNear } from './sold-prices'
import { reportFinal, reportStates } from './report-guide'
import { shareFor } from './booklet-share'
import { figureText, homeFrom, parseSaved } from './valuation-check'
import { isBoilerplate } from './email-import'

const PHONE = '020 8904 9005'
const POSTCODE = /\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})\b/i
const gbp = (n: number) => `£${n.toLocaleString('en-GB')}`

/** Which set of emails fits: a sales or rental valuation, a buyer or a tenant. Unsorted ones default to sales. */
export const emailKindFor = (side: SideResult['side'], valuation: boolean): EnquiryEmailKind =>
  side === 'lettings' ? (valuation ? 'lettings-valuation' : 'tenant') : valuation ? 'sales-valuation' : 'buyer'

/** "Label: value" lines of an enquiry's message, and anything else as plain lines. */
export function detailLines(message: string | null): { label: string | null; value: string }[] {
  return (message ?? '').split('\n').map((l) => l.trim()).filter(Boolean)
    // Form boilerplate says nothing about what they want.
    .filter((l) => !/^(you have a new form submission:?|new submission from contact form|subject:\s*new submission from contact form)$/i.test(l))
    .map((l) => {
      const m = /^([A-Z][A-Za-z ’'()/-]{1,32}):\s*(.+)$/.exec(l)
      return m ? { label: m[1], value: m[2] } : { label: null, value: l }
    })
    // Name, email and phone are shown at the top already.
    .filter((l) => !l.label || !/^(name|full name|your name|e-?mail|email address|your email|phone|telephone|tel|mobile|phone number|contact number)$/i.test(l.label))
}

/** The first real 5-star Google review that reads well in an email: not too short to say anything, not too long. */
function quote(list: Review[]) {
  const ok = list.filter((r) => r.source === 'Google review' && (r.rating ?? 0) >= 5 && r.text.length >= 80)
  // Reviews copied from a screenshot can be cut off ("…more"): an unfinished sentence reads badly in an email.
  ok.sort((a, b) => Number(/(…|\.\.\.)\s*$/.test(a.text)) - Number(/(…|\.\.\.)\s*$/.test(b.text)))
  const r = ok.find((x) => x.text.length <= 420) ?? ok[0]
  if (!r) return null
  const text = r.text.length > 420 ? `${r.text.slice(0, r.text.lastIndexOf(' ', 400))}…` : r.text
  return { text, name: r.name, date: r.date }
}

/** Everything the enquiry page needs: the enquiry, its property, how it was sorted, and the email context. */
/**
 * Their home (valuations) or the address of the listing they asked about, from the enquiry's own details, and its
 * postcode. Never a portal's small print (it has the portal's own postcode in it). For a valuation, their own
 * address is the home to value. The address comes without its postcode.
 */
export function homeOf(e: Pick<Enquiry, 'message' | 'postcode'>, valuation: boolean): { address: string | null; postcode: string | null } {
  const lines = detailLines(e.message)
  const field = (re: RegExp) => lines.find((l) => l.label && re.test(l.label))?.value ?? null
  const ok = (v: string | null) => (v && !isBoilerplate(v) ? v : null)
  const junk = [field(/^(address|property)$/i), field(/^about$/i)].find((v) => v && isBoilerplate(v)) ?? null
  const named = ok(field(/^(address|property)$/i)) ?? (() => { const a = ok(field(/^about$/i)); return a && !/^£/.test(a) ? a : null })()
    ?? (valuation ? ok(field(/^their address$/i)) : null)
  const address = named?.replace(/,?\s*[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\s*$/i, '').trim() || null
  // A postcode saved from the small print is ignored too.
  const savedPc = e.postcode && !(junk && junk.toUpperCase().replace(/\s+/g, '').includes(e.postcode.toUpperCase().replace(/\s+/g, ''))) ? e.postcode : null
  const pcMatch = (savedPc ?? named ?? '').match(POSTCODE)
  return { address, postcode: pcMatch ? `${pcMatch[1]} ${pcMatch[2]}`.toUpperCase() : null }
}

export async function enquiryWorkspace(id: string, me: { name: string }) {
  await ready()
  const e = await db.query.enquiries.findFirst({ where: eq(enquiries.id, id) })
  if (!e) return null
  const [p, contact, box, base, google, salesReviews, lettingsReviews] = await Promise.all([
    e.propertyId ? getProperty(e.propertyId) : Promise.resolve(null as FullProperty | null),
    e.contactId ? db.query.contacts.findFirst({ where: eq(contacts.id, e.contactId) }) : Promise.resolve(undefined),
    mailboxStatus().catch(() => null),
    knownBase(),
    googleSummary().catch(() => ({ rating: null, count: null, url: null })),
    reviewsFor('sales', 12).catch(() => [] as Review[]),
    reviewsFor('lettings', 12).catch(() => [] as Review[]),
  ])
  const sorted = sortEnquiry(e, p?.channel, contact?.roles)
  const valuation = isValuation(e)
  const lines = detailLines(e.message)
  const { address: homeAddress, postcode } = homeOf(e, valuation)
  const address = p ? null : homeAddress
  const kind = emailKindFor(sorted.side, valuation)
  const ep = p ? emailProperty(p, base) : null
  const home = homeFrom(e.message)
  const near = postcode && valuation && sorted.side !== 'lettings' ? await salesNear(postcode, { limit: 4, type: home.type, beds: home.beds }).catch(() => null) : null
  const ctx: EnquiryEmailContext = {
    kind, name: e.name, address: address ?? (ep ? null : postcode), postcode,
    property: ep ? { url: ep.url, address: ep.address, fullAddress: p ? fullAddress(p, null) || null : null, priceText: ep.priceText, photo: ep.photos[0] ?? null, specs: ep.specs.slice(0, 3) } : null,
    sold: (near?.recent ?? []).slice(0, 4).map((s) => ({
      where: [s.street, s.postcode].filter(Boolean).join(', '), type: s.typeLabel, price: gbp(s.price),
      when: new Date(`${s.soldOn}T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
    })),
    base, sender: { name: me.name, phone: PHONE, email: box?.user ?? 'info@prestonhillestates.com' },
    // A real five-star Google review (short enough to read in an email), with the honest overall rating.
    brand: { rating: google.rating, count: google.count, reviewsUrl: google.url, sales: quote(salesReviews), lettings: quote(lettingsReviews) },
  }
  // Their personal property report (the valuation booklet at its private link), for the first email.
  // Only once it's finalised (the OnTheMarket guide is in and the guide price set): a half-finished report is never sent.
  const reportReady = valuation ? await reportFinal(e.id).catch(() => false) : false
  const reportOld = valuation ? (await reportStates([e.id]).catch(() => null))?.get(e.id) ?? null : null
  if (valuation && reportReady) {
    const token = await shareFor(e.id).catch(() => null)
    if (token) ctx.report = { url: `${base}/report/${token}`, image: `${base}/report/${token}/photo` }
  }
  // What staff settled on in the valuation check, for the "Your valuation" email.
  const saved = parseSaved(e.valuation)
  const rent = kind === 'lettings-valuation'
  if (saved) {
    ctx.figure = figureText(saved.low, saved.high, rent) || undefined
    ctx.evidence = saved.comps.slice(0, 4).map((c) => ({
      where: c.address || 'A similar home', price: `£${c.price.toLocaleString('en-GB')}${c.kind === 'rent' || rent ? ' pcm' : ''}`,
      what: `${c.kind === 'sold' ? 'Sold' : c.kind === 'rent' ? 'Let' : rent ? 'Asking rent' : 'Asking price'}${c.beds ? ` · ${c.beds} bed` : ''}`,
    }))
  }
  // Our live listings, to put one in a buyer or tenant email. When the enquiry isn't linked to one but its text
  // clearly names one (Zoopla and OnTheMarket emails give the address), that one is suggested.
  const live = valuation ? [] : await listPublished({}).catch(() => [])
  const listings = listingOptions(live, base)
  const suggested = !p && live.length ? listingNamedIn(`${e.message ?? ''}\n${e.postcode ?? ''}`, live) : null
  return { e, p, contact: contact ?? null, sorted, valuation, kind, ctx, lines, saved, mailboxReady: !!box?.hasPassword, listings, suggested, reportReady, reportStale: reportOld?.stale ? reportOld.madeOn : null }
}
