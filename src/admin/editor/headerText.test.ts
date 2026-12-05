import { describe, expect, it } from 'vitest'
import { datelineText, singleLine } from './headerText'

describe('singleLine', () => {
  it('joins lines with one space', () => {
    expect(
      singleLine('A title\n  that wrapped\r\nhere')
    ).toBe('A title that wrapped here')
  })

  it('trims the ends and keeps inner spaces', () => {
    expect(singleLine(' Two  spaces \n')).toBe(
      'Two  spaces'
    )
  })
})

describe('datelineText', () => {
  it('formats the date in the post language', () => {
    expect(datelineText('2026-12-04', 'en')).toBe(
      'December 4, 2026'
    )
    expect(datelineText('2026-12-04', 'sv')).toBe(
      '4 december 2026'
    )
  })

  it('falls back to English for a tag Intl rejects', () => {
    expect(datelineText('2026-12-04', 'e-')).toBe(
      'December 4, 2026'
    )
    expect(datelineText('2026-12-04', '')).toBe(
      'December 4, 2026'
    )
  })
})
