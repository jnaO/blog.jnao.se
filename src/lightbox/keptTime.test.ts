import { describe, expect, it } from 'vitest'
import { keptTime } from './keptTime'

describe('keptTime', () => {
  it('is undefined for a video that never played', () => {
    expect(
      keptTime({
        played: { length: 0 },
        currentTime: 4,
        ended: false
      })
    ).toBeUndefined()
  })

  it('is the current time of a played video', () => {
    expect(
      keptTime({
        played: { length: 1 },
        currentTime: 12.5,
        ended: false
      })
    ).toBe(12.5)
  })

  it('is the start once the video has ended', () => {
    expect(
      keptTime({
        played: { length: 1 },
        currentTime: 30,
        ended: true
      })
    ).toBe(0)
  })
})
