import { describe, expect, it } from 'vitest'
import { bookingWhatsApp, greetName, otherBookingEmail, textToHtml } from './booking-confirm-rules'

describe('greetName', () => {
  it('uses the first name, or the title and surname', () => {
    expect(greetName('Sarah Jones')).toBe('Sarah')
    expect(greetName('Mrs Joshi')).toBe('Mrs Joshi')
    expect(greetName('mrs. Vandana Joshi')).toBe('Mrs Joshi')
    expect(greetName('Mr')).toBe('')
    expect(greetName('')).toBe('')
  })
})

describe('bookingWhatsApp', () => {
  const base = { first: 'Mrs Joshi', when: 'Tuesday 8 December at 14:00', address: '139a Carlton Avenue East, Wembley, HA9 8PU', staff: 'Jamil Ahmed', me: 'Jamil Ahmed', letting: false }
  it('confirms a viewing with the time and the full address', () => {
    const t = bookingWhatsApp({ ...base, kind: 'viewing' })
    expect(t).toContain('Hi Mrs Joshi, this is Jamil from Preston Hill Estates. Your viewing is confirmed for *Tuesday 8 December at 14:00*.')
    expect(t).toContain('139a Carlton Avenue East, Wembley, HA9 8PU')
    expect(t).toContain('I’ll meet you there. If you need to change the time')
    expect(t).toContain('020 8904 9005')
  })
  it('names who is going when someone else sends it', () => {
    expect(bookingWhatsApp({ ...base, kind: 'viewing', me: 'Moniba' })).toContain('Jamil will meet you there.')
  })
  it('says what a valuation visit involves', () => {
    const t = bookingWhatsApp({ ...base, kind: 'valuation', letting: true })
    expect(t).toContain('Your rental valuation is booked for')
    expect(t).toContain('about half an hour')
  })
})

describe('emails', () => {
  it('a general appointment email has no placeholders', () => {
    const m = otherBookingEmail({ kind: 'other', first: '', when: 'Monday 7 December at 10:00', address: '', staff: 'Fred Khan', me: 'Fred Khan', letting: false, unsubscribeUrl: null })
    expect(m.subject).toBe('Your appointment is booked: Monday 7 December at 10:00')
    expect(m.text).toContain('Hello,')
    expect(m.text).toContain('Fred will see you then.')
    expect(m.text).not.toMatch(/undefined|null/)
  })
  it('turns the edited text into paragraphs, links and a small unsubscribe line', () => {
    const h = textToHtml('Hi Sam,\n\nSee https://example.com/x <now>\n\nBest wishes,\nFred\n\nDon’t want emails from us? Just reply “stop”.')
    expect(h).toContain('<p>Hi Sam,</p>')
    expect(h).toContain('<a href="https://example.com/x"')
    expect(h).toContain('&lt;now&gt;')
    expect(h).toContain('Best wishes,<br>Fred')
    expect(h).toContain('font-size:12px;color:#888')
  })
})
