import { describe, expect, it } from 'vitest'
import { afterNativePlayer } from './nativePlayer'

describe('afterNativePlayer', () => {
  it('keeps playing a video that still plays', () => {
    expect(
      afterNativePlayer({ paused: false, ended: false })
    ).toBe('playing')
  })

  it('keeps the paused frame of a paused video', () => {
    expect(
      afterNativePlayer({ paused: true, ended: false })
    ).toBe('paused')
  })

  it('returns an ended video to the poster', () => {
    expect(
      afterNativePlayer({ paused: true, ended: true })
    ).toBe('poster')
    expect(
      afterNativePlayer({ paused: false, ended: true })
    ).toBe('poster')
  })
})
