import { describe, expect, it } from 'vitest'
import { ENQUIRY_TEMPLATES, renderEnquiryEmail, type EnquiryEmailContext, type EnquiryEmailKind } from './enquiry-email'
import { bookingEmail, thankYouEmail } from './followup-rules'
import { LETTER_AFTER, LETTER_BEFORE } from './postal-letter-rules'

// The email audit (December 2026): fixes that must stay fixed.
const ctx = (kind: EnquiryEmailKind): EnquiryEmailContext => ({
  kind, name: 'Daxa Khetani', address: kind.includes('valuation') ? '41 Gordon Road, Harrow' : null, postcode: 'HA3 5RY',
  property: kind.includes('valuation') ? null : { url: 'https://www.prestonhillestates.com/p', address: 'Church Lane, Harrow HA3', fullAddress: '59 Church Lane, Harrow, HA3 7EB', priceText: '£1,650 pcm', photo: null, specs: [] },
  sold: [], base: 'https://www.prestonhillestates.com', sender: { name: 'Fred Khan', phone: '020 8904 9005', email: 'info@prestonhillestates.com' },
})
const all = () => (Object.keys(ENQUIRY_TEMPLATES) as EnquiryEmailKind[]).flatMap((k) => ENQUIRY_TEMPLATES[k].map((t) => {
  const c = ctx(k), x = { when: 'Saturday 12 December at 11am', times: 'Saturday 12 December, 11am', figure: '£550,000' }
  return { key: `${k}/${t.key}`, subject: t.subject(c, x), ...renderEnquiryEmail(c, t, t.subject(c, x), t.message(c, x), x) }
}))

describe('every enquiry email', () => {
  it('has no pressure lines, gimmicks or stock phrases', () => {
    for (const m of all()) expect(`${m.subject}\n${m.html}`, m.key).not.toMatch(/go quickly|won’t last|act fast|we’ve made something for you|standard reply|without the headaches|than ever|I hope you’re well|delighted|don’t hesitate/i)
  })
  it('describes the holding deposit as the Tenant Fees Act allows', () => {
    const html = all().find((m) => m.key === 'tenant/confirm')!.html
    expect(html).not.toMatch(/Refundable, and it comes off/)
    expect(html).toContain('can be kept if you withdraw or give false information')
  })
  it('gives the full address once a viewing is booked', () => {
    for (const k of ['buyer/confirm', 'tenant/confirm']) expect(all().find((m) => m.key === k)!.html).toContain('59 Church Lane, Harrow, HA3 7EB')
  })
  it('shows the whole maintenance line for landlords, not half a sentence', () => {
    expect(all().find((m) => m.key === 'lettings-valuation/thanks')!.html).toContain('We arrange the work with trusted local tradespeople')
  })
})

describe('the visit length is the same everywhere', () => {
  it('30 to 45 minutes for a sale, about half an hour for a rental', () => {
    expect(thankYouEmail({ first: 'Daxa', address: null, letting: false, me: '', unsubscribeUrl: null }).text).toContain('30 to 45 minutes')
    expect(thankYouEmail({ first: 'Daxa', address: null, letting: true, me: '', unsubscribeUrl: null }).text).toContain('about half an hour')
    const b = bookingEmail('confirm', { first: 'Daxa', when: 'Sat 12 Dec, 11:00', address: null, staff: 'Fred Khan', letting: true, me: 'Fred Khan', unsubscribeUrl: null })
    expect(b.subject).toBe('Your rental valuation is booked: Sat 12 Dec, 11:00')
    expect(b.text).toContain('about half an hour')
  })
  it('the posted letters don’t give a length that’s wrong for rentals', () => {
    expect(`${LETTER_BEFORE}\n${LETTER_AFTER}`).not.toMatch(/30 minutes|delighted|big decision/)
  })
})
