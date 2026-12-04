import { describe, expect, it } from 'vitest'
import { SITE_URL } from './constants'

describe('SITE_URL', () => {
  it('is an https origin with no path or trailing slash', () => {
    expect(SITE_URL.startsWith('https://')).toBe(true)
    expect(new URL(SITE_URL).origin).toBe(SITE_URL)
  })
})
