import { describe, expect, it } from 'vitest'
import {
  type SeekableMedia,
  seekVideo
} from './videoPlayback'

const fakeMedia = (readyState: number, currentTime = 0) => {
  const listeners: Record<string, (() => void)[]> = {}
  const media: SeekableMedia & {
    fire: (type: string) => void
    listenerCount: () => number
  } = {
    currentTime,
    readyState,
    addEventListener: (type, listener, options) => {
      const run = () => {
        if (options?.once)
          listeners[type] = listeners[type].filter(
            (entry) => entry !== run
          )
        listener()
      }
      listeners[type] = [...(listeners[type] ?? []), run]
    },
    fire: (type) => {
      for (const listener of [...(listeners[type] ?? [])])
        listener()
    },
    listenerCount: () =>
      Object.values(listeners).flat().length
  }
  return media
}

describe('seekVideo', () => {
  it('sets the time and adds no listener once metadata is loaded', () => {
    const media = fakeMedia(1)
    seekVideo(media, 20)
    expect(media.currentTime).toBe(20)
    expect(media.listenerCount()).toBe(0)
  })

  it('does nothing when metadata is loaded and the time is already the target', () => {
    const media = fakeMedia(1, 20)
    seekVideo(media, 20)
    expect(media.currentTime).toBe(20)
    expect(media.listenerCount()).toBe(0)
  })

  it('sets the time again on loadedmetadata when it was set before metadata', () => {
    const media = fakeMedia(0)
    seekVideo(media, 20)
    expect(media.currentTime).toBe(20)
    media.currentTime = 67
    media.fire('loadedmetadata')
    expect(media.currentTime).toBe(20)
  })

  it('re-applies a target of 0 on loadedmetadata', () => {
    const media = fakeMedia(0, 5)
    seekVideo(media, 0)
    media.currentTime = 67
    media.fire('loadedmetadata')
    expect(media.currentTime).toBe(0)
  })

  it('still re-applies before metadata when the time already reads as the target', () => {
    const media = fakeMedia(0, 0)
    seekVideo(media, 0)
    media.currentTime = 67
    media.fire('loadedmetadata')
    expect(media.currentTime).toBe(0)
  })

  it('re-applies only on the first loadedmetadata', () => {
    const media = fakeMedia(0)
    seekVideo(media, 20)
    media.fire('loadedmetadata')
    media.currentTime = 30
    media.fire('loadedmetadata')
    expect(media.currentTime).toBe(30)
    expect(media.listenerCount()).toBe(0)
  })
})
