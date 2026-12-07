import { describe, expect, it } from 'vitest'
import { answersText, viewingBookingEmail, viewingInviteEmail, viewingSlots, viewingTimes } from './viewing-rules'
import { contentChecks } from './sense-check-rules'

const invite = () => viewingInviteEmail({ first: 'Daxa', home: 'Church Lane, Harrow HA3', price: 'Guide price £550,000', photo: null, homeUrl: 'https://www.prestonhillestates.com/properties/phe1-church-lane', bookUrl: 'https://www.prestonhillestates.com/viewing/abc123', me: 'Fred Khan', unsubscribeUrl: 'https://www.prestonhillestates.com/unsubscribe?x=1' })

describe('the viewing invitation', () => {
  it('thanks them by name, links to the booking page and never shows a door number', () => {
    const m = invite()
    expect(m.subject).toBe('Book a viewing: Church Lane, Harrow HA3')
    expect(m.text).toMatch(/^Hi Daxa,/)
    expect(m.text).toContain('Choose a viewing time: https://www.prestonhillestates.com/viewing/abc123')
    expect(m.text).toMatch(/first-time buyer, have a home to sell/)
    expect(m.html).toContain('Choose a viewing time')
    expect(m.text).not.toMatch(/\b\d+ Church Lane/)
  })
  it('passes the sense-check rules as the listing email it is', () => {
    const m = invite()
    const checks = contentChecks({ subject: m.subject, text: m.text, channel: 'email' }, { first: 'Daxa', postcode: null, prices: [], reportFinal: false, ourHosts: ['www.prestonhillestates.com'], listing: { prices: [550000], postcode: 'HA3 7EB' } })
    expect(checks.filter((c) => !c.ok)).toEqual([])
  })
  it('blocks a price that isn’t the listing’s', () => {
    const checks = contentChecks({ subject: 'Book a viewing', text: 'Hi Daxa,\n\nThe home is £575,000. Reply stop to stop these emails.', channel: 'email' }, { first: 'Daxa', postcode: null, prices: [], reportFinal: false, ourHosts: ['www.prestonhillestates.com'], listing: { prices: [550000], postcode: null } })
    expect(checks.find((c) => c.name === 'Prices match the listing')).toMatchObject({ ok: false, level: 'block' })
  })
})

describe('the times on offer', () => {
  it('half-hourly within opening hours, mornings only on Saturday, none on Sunday', () => {
    expect(viewingTimes(2)[0]).toBe('10:00')
    expect(viewingTimes(2).at(-1)).toBe('17:00')
    expect(viewingTimes(6).at(-1)).toBe('12:30')
    expect(viewingTimes(0)).toEqual([])
  })
  it('starts tomorrow, skips Sunday and leaves out times the home is already booked', () => {
    // Saturday 5 December 2026: tomorrow is Sunday, so the first day is Monday 7th.
    const days = viewingSlots('2026-12-05', (d, t) => d === '2026-12-07' && (t === '11:00' || t === '11:30'), (d) => d, 3)
    expect(days.map((d) => d.date)).toEqual(['2026-12-07', '2026-12-08', '2026-12-09'])
    expect(days[0].times).not.toContain('11:00')
    expect(days[0].times).toContain('12:00')
  })
})

describe('the confirmation and their answers', () => {
  it('gives the full address once it’s booked', () => {
    const m = viewingBookingEmail('confirm', { first: 'Daxa', when: 'Tue 8 Dec, 11:00', address: '59 Church Lane, Harrow HA3 7EB', staff: 'Fred Khan', me: 'Fred Khan', unsubscribeUrl: null })
    expect(m.subject).toBe('Your viewing is booked: Tue 8 Dec, 11:00')
    expect(m.text).toContain('The address is 59 Church Lane, Harrow HA3 7EB. Fred will meet you there.')
  })
  it('reads their position plainly', () => {
    expect(answersText({ position: 'ftb', buying: 'mortgage', aip: 'no' })).toBe('First-time buyer; with a mortgage, mortgage agreement in principle: not yet')
    expect(answersText({ position: 'selling', buying: 'cash' })).toBe('I have a home to sell; cash')
  })
})
