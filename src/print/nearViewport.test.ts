import { describe, expect, it } from 'vitest'
import {
  FREE_BAND,
  FREE_MARGIN,
  nextNear,
  outsideBand,
  PRINT_MARGIN
} from './nearViewport'

describe('nextNear', () => {
  it.each([
    ['print', true, true, true],
    ['print', true, false, true],
    ['print', false, true, true],
    ['print', false, false, false],
    ['free', true, true, true],
    ['free', true, false, false],
    ['free', false, true, false],
    ['free', false, false, false]
  ] as const)(
    'band %s, near %s, intersecting %s -> %s',
    (band, near, intersecting, expected) => {
      expect(nextNear(near, band, intersecting)).toBe(
        expected
      )
    }
  )

  it('keeps near between the bands', () => {
    expect(nextNear(true, 'print', false)).toBe(true)
    expect(nextNear(false, 'free', true)).toBe(false)
  })

  it('names the margins', () => {
    expect(PRINT_MARGIN).toBe('100% 0px')
    expect(FREE_MARGIN).toBe('200% 0px')
  })
})

describe('outsideBand', () => {
  const VH = 1000
  const at = (top: number, bottom: number) => ({
    top,
    bottom
  })

  it.each([
    ['inside the viewport', at(100, 400), false],
    ['just above the free band', at(-2500, -2000.5), true],
    [
      'touching the free band above',
      at(-2500, -2000),
      false
    ],
    ['just below the free band', at(3000.5, 3500), true],
    ['touching the free band below', at(3000, 3500), false],
    ['spanning the whole band', at(-5000, 5000), false]
  ])('%s', (_, rect, expected) => {
    expect(outsideBand(rect, VH, FREE_BAND)).toBe(expected)
  })

  it('derives the margins from the bands', () => {
    expect(FREE_MARGIN).toBe(`${FREE_BAND * 100}% 0px`)
  })
})
