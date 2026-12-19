import { describe, expect, it } from 'vitest'
import {
  CENTRE_BAND,
  CENTRE_MARGIN,
  inCentreBand
} from './centreBand'

const VH = 1000
const centredAt = (mid: number, half = 50) => ({
  top: mid - half,
  bottom: mid + half
})

describe('inCentreBand', () => {
  it.each([
    ['at the viewport centre', centredAt(500), true],
    ['at 30% of the height', centredAt(300), true],
    ['at 70% of the height', centredAt(700), true],
    ['just above 30%', centredAt(299.5), false],
    ['just below 70%', centredAt(700.5), false],
    ['above the viewport', centredAt(-200), false],
    ['below the viewport', centredAt(1400), false]
  ])('a rect centred %s: %s', (_, rect, expected) => {
    expect(inCentreBand(rect, VH)).toBe(expected)
  })

  it('reads a rect taller than the viewport by its midpoint', () => {
    expect(
      inCentreBand({ top: -2000, bottom: 1200 }, VH)
    ).toBe(false)
    expect(
      inCentreBand({ top: -900, bottom: 1900 }, VH)
    ).toBe(true)
  })

  it('derives the observer margin from the band', () => {
    expect(CENTRE_BAND).toBe(0.2)
    expect(CENTRE_MARGIN).toBe('-30% 0px -30% 0px')
  })
})
