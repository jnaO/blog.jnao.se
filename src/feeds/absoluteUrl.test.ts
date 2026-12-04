import { describe, expect, it } from 'vitest'
import { SITE_URL } from '@/constants'
import { absoluteUrl } from './absoluteUrl'

describe('absoluteUrl', () => {
  it('resolves a path against the site origin', () => {
    expect(absoluteUrl('/')).toBe(`${SITE_URL}/`)
    expect(absoluteUrl('/a-post')).toBe(
      `${SITE_URL}/a-post`
    )
  })
})
