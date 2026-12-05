import { describe, expect, it } from 'vitest'
import { replacedLeadImage } from './LeadImageControls'

describe('replacedLeadImage', () => {
  it('takes the upload and clears the alt text and caption', () => {
    expect(
      replacedLeadImage({
        ok: true,
        src: '/images/a/new.jpg',
        width: 1600,
        height: 900
      })
    ).toEqual({
      src: '/images/a/new.jpg',
      alt: '',
      width: 1600,
      height: 900
    })
  })
})
