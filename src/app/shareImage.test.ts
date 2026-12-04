import { describe, expect, it } from 'vitest'
import { SHARE_IMAGE } from './shareImage'

describe('SHARE_IMAGE', () => {
  it('points at the generated card at 1200x630 with an alt', () => {
    expect(SHARE_IMAGE).toMatchObject({
      src: '/opengraph-image',
      width: 1200,
      height: 630
    })
    expect(SHARE_IMAGE.alt).not.toBe('')
  })
})
