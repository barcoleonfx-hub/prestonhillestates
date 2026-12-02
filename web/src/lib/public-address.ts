// The website never shows door numbers: a property's public address is its street, area and the first half of the
// postcode, without the house or flat number (for the owners' and tenants' safety). Kept free of server code so it's
// easy to test.

const UNIT = /^(?:flat|apartment|apt\.?|unit|maisonette|no\.?|number|plot)\s*[\w/-]*\s*,?\s*/i
const NUMBER = /^\d+[a-z]?(?:\s*[-–/]\s*\d+[a-z]?)?(?:\s*,)?\s+(?=\S)/i
const FULL_POSTCODE = /\b([A-Z]{1,2}\d[A-Z\d]?)\s*\d[A-Z]{2}\b/gi

/** One part of an address ("Flat 2, 37a Leeland Way") without its unit or door number ("Leeland Way"). */
function stripPart(part: string): string {
  let s = part.trim()
  for (let i = 0; i < 3; i++) {
    const next = s.replace(UNIT, '').replace(NUMBER, '').trim()
    if (next === s) break
    s = next
  }
  // A part that was only a number ("37", "Flat 2") disappears.
  if (/^[A-Z]{1,2}\d[A-Z\d]?$/i.test(s)) return s.toUpperCase() // a postcode district (HA3) stays
  return /^[\d\s/a-z-]{0,6}$/i.test(s) && /\d/.test(s) ? '' : s
}

/** An address safe to show on the website: no flat or door numbers, and only the first half of the postcode. */
export function publicAddress(address: string): string {
  const parts = address.replace(FULL_POSTCODE, '$1').split(',').map(stripPart).filter(Boolean)
  return parts.join(', ').replace(/\s{2,}/g, ' ').trim()
}
