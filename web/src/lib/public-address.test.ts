import { describe, expect, it } from 'vitest'
import { publicAddress } from './public-address'

describe('public addresses never show door numbers', () => {
  it('takes off house and flat numbers', () => {
    expect(publicAddress('37 Leeland Way')).toBe('Leeland Way')
    expect(publicAddress('260 Everton Court')).toBe('Everton Court')
    expect(publicAddress('37a Leeland Way, London NW10')).toBe('Leeland Way, London NW10')
    expect(publicAddress('Flat 2, 14 Woodcock Hill, Harrow HA3')).toBe('Woodcock Hill, Harrow HA3')
    expect(publicAddress('Flat 2 Kenton Court, Kenton Road')).toBe('Kenton Court, Kenton Road')
    expect(publicAddress('12-14 Preston Road, Wembley')).toBe('Preston Road, Wembley')
    expect(publicAddress('Apartment 5, 3 Station Approach')).toBe('Station Approach')
  })
  it('keeps only the first half of the postcode', () => {
    expect(publicAddress('4 Kenton Park Avenue, Harrow, HA3 0PS')).toBe('Kenton Park Avenue, Harrow, HA3')
    expect(publicAddress('Carlton Avenue East, Wembley HA9 8LZ')).toBe('Carlton Avenue East, Wembley HA9')
  })
  it('leaves addresses with no number alone', () => {
    expect(publicAddress('Carlton Avenue East, Wembley HA9')).toBe('Carlton Avenue East, Wembley HA9')
    expect(publicAddress('The Old Rectory, Harrow on the Hill')).toBe('The Old Rectory, Harrow on the Hill')
    expect(publicAddress('Kenton Road, Harrow HA3')).toBe('Kenton Road, Harrow HA3')
  })
})
