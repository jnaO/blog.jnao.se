import { describe, expect, it } from 'vitest'
import {
  FREE_MARGIN,
  nextNear,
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
