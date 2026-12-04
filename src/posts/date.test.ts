import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatPostDate } from './date'

describe('formatPostDate', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it.each([
    ['en', '2026-12-04', 'December 4, 2026'],
    ['sv', '2026-12-04', '4 december 2026']
  ])('formats %s %s as %s', (lang, date, expected) => {
    expect(formatPostDate(date, lang)).toBe(expected)
  })

  it.each(['America/Los_Angeles', 'Pacific/Kiritimati'])(
    'keeps the calendar date in time zone %s',
    (zone) => {
      vi.stubEnv('TZ', zone)
      expect(formatPostDate('2026-01-01', 'en')).toBe(
        'January 1, 2026'
      )
    }
  )
})
