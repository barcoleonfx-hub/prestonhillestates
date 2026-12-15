import { describe, expect, it } from 'vitest'
import { parseMediaPath, sized } from './media-size'

describe('sized photo addresses', () => {
  it('puts the width in the path', () => {
    expect(sized('/media/properties/p1/photo/a.jpg', 800)).toBe('/media/w800/properties/p1/photo/a.jpg')
    expect(sized('https://www.prestonhillestates.com/media/properties/p1/photo/a.jpg', 1200)).toBe('https://www.prestonhillestates.com/media/w1200/properties/p1/photo/a.jpg')
    expect(sized('/media/properties/p1/photo/a.jpg', 500)).toBe('/media/w800/properties/p1/photo/a.jpg')
  })
  it('leaves other addresses alone', () => {
    expect(sized('/img/founder.jpg', 800)).toBe('/img/founder.jpg')
    expect(sized('/media/w400/properties/x.jpg', 800)).toBe('/media/w400/properties/x.jpg')
    expect(sized('/media/properties/x.jpg?w=400', 800)).toBe('/media/properties/x.jpg?w=400')
    expect(sized(null, 800)).toBe(null)
  })
  it('reads the width back', () => {
    expect(parseMediaPath(['w800', 'properties', 'p1', 'a.jpg'])).toEqual({ key: 'properties/p1/a.jpg', width: 800, original: false })
    expect(parseMediaPath(['original', 'properties', 'a.jpg'])).toEqual({ key: 'properties/a.jpg', width: null, original: true })
    expect(parseMediaPath(['properties', 'a.jpg'])).toEqual({ key: 'properties/a.jpg', width: null, original: false })
  })
})
