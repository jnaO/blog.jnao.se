import { describe, expect, it } from 'vitest'
import {
  nextUploadErrors,
  uploadStatusText
} from './uploadStatus'

describe('uploadStatusText', () => {
  it('is undefined with nothing uploading', () => {
    expect(uploadStatusText()).toBeUndefined()
  })

  it('names the image uploading', () => {
    expect(uploadStatusText(undefined, 'a.jpg')).toBe(
      'Uploading a.jpg…'
    )
  })

  it.each([
    [{ name: 'c.mov' }, 'Sending c.mov…'],
    [{ name: 'c.mov', step: 'poster' }, 'Encoding c.mov…'],
    [{ name: 'c.mov', step: 'encode' }, 'Encoding c.mov…'],
    [
      { name: 'c.mov', step: 'encode', progress: 0.42 },
      'Encoding c.mov… 42%'
    ],
    [
      { name: 'c.mov', step: 'encode', progress: 0 },
      'Encoding c.mov… 0%'
    ],
    [
      { name: 'c.mov', step: 'upload', progress: 1 },
      'Uploading c.mov…'
    ]
  ] as const)('reads %j as %j', (video, text) => {
    expect(uploadStatusText(video)).toBe(text)
  })

  it('shows the video over an image', () => {
    expect(
      uploadStatusText({ name: 'c.mov' }, 'a.jpg')
    ).toBe('Sending c.mov…')
  })

  it('names the clip whose poster is being made', () => {
    expect(
      uploadStatusText(undefined, undefined, 'punka.mp4')
    ).toBe('Making the poster for punka.mp4…')
  })

  it('shows a clip publishing over a poster', () => {
    expect(
      uploadStatusText(
        { name: 'c.mov' },
        undefined,
        'punka.mp4'
      )
    ).toBe('Sending c.mov…')
  })
})

describe('nextUploadErrors', () => {
  const none = {
    video: undefined,
    image: undefined,
    shown: undefined
  }

  it('shows a new video error', () => {
    expect(
      nextUploadErrors(none, {
        video: 'v',
        image: undefined
      }).shown
    ).toBe('v')
  })

  it('shows a newer image error over an older video error', () => {
    const withVideo = nextUploadErrors(none, {
      video: 'v',
      image: undefined
    })
    expect(
      nextUploadErrors(withVideo, {
        video: 'v',
        image: 'i'
      }).shown
    ).toBe('i')
  })

  it('shows a newer video error over an older image error', () => {
    const withImage = nextUploadErrors(none, {
      video: undefined,
      image: 'i'
    })
    expect(
      nextUploadErrors(withImage, {
        video: 'v',
        image: 'i'
      }).shown
    ).toBe('v')
  })

  it('falls back to the other error when the shown one clears', () => {
    const both = nextUploadErrors(
      nextUploadErrors(none, {
        video: 'v',
        image: undefined
      }),
      { video: 'v', image: 'i' }
    )
    expect(
      nextUploadErrors(both, {
        video: 'v',
        image: undefined
      }).shown
    ).toBe('v')
  })

  it('keeps showing the newer error when the older one clears', () => {
    const both = nextUploadErrors(
      nextUploadErrors(none, {
        video: 'v',
        image: undefined
      }),
      { video: 'v', image: 'i' }
    )
    expect(
      nextUploadErrors(both, {
        video: undefined,
        image: 'i'
      }).shown
    ).toBe('i')
  })

  it('shows nothing once both clear', () => {
    const withVideo = nextUploadErrors(none, {
      video: 'v',
      image: undefined
    })
    expect(
      nextUploadErrors(withVideo, {
        video: undefined,
        image: undefined
      }).shown
    ).toBeUndefined()
  })
})
