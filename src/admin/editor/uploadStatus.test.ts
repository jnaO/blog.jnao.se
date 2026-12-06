import { describe, expect, it } from 'vitest'
import { uploadStatusText } from './uploadStatus'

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
