import { describe, expect, it, vi } from 'vitest'
import {
  isRepeatHashClick,
  parseVideoHash,
  pauseUnlessStarted,
  restoresScroll,
  type SeekableMedia,
  seekVideo,
  videoTarget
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

describe('parseVideoHash', () => {
  it('is undefined for an empty hash, a bare # and other fragments', () => {
    expect(parseVideoHash('')).toBeUndefined()
    expect(parseVideoHash('#')).toBeUndefined()
    expect(parseVideoHash('#fn-1')).toBeUndefined()
    expect(parseVideoHash('#t=5')).toBeUndefined()
  })

  it('reads the bare form as an id', () => {
    expect(parseVideoHash('#video-punka')).toEqual({
      id: 'video-punka'
    })
  })

  it('reads the time after the first @ in whole milliseconds', () => {
    expect(parseVideoHash('#video-punka@1:10')).toEqual({
      id: 'video-punka',
      seconds: 70
    })
    expect(parseVideoHash('#video-punka@0')).toEqual({
      id: 'video-punka',
      seconds: 0
    })
    expect(parseVideoHash('#video-punka@0:01.5')).toEqual({
      id: 'video-punka',
      seconds: 1.5
    })
    expect(
      parseVideoHash('#video-punka@0:01.0004')
    ).toEqual({
      id: 'video-punka',
      seconds: 1
    })
  })

  it('decodes percent-encoding, @ included', () => {
    expect(parseVideoHash('#video-punka%400:20')).toEqual({
      id: 'video-punka',
      seconds: 20
    })
    expect(parseVideoHash('#%76ideo-punka@5')).toEqual({
      id: 'video-punka',
      seconds: 5
    })
  })

  it('keeps the raw text when percent-encoding is malformed', () => {
    expect(parseVideoHash('#video-punka@%E0%A4%A')).toEqual(
      {
        id: 'video-punka'
      }
    )
    expect(parseVideoHash('#video-pun%ka')).toEqual({
      id: 'video-pun%ka'
    })
  })

  it('lands on the video without a time when the time does not parse', () => {
    expect(parseVideoHash('#video-punka@bad')).toEqual({
      id: 'video-punka'
    })
    expect(parseVideoHash('#video-punka@')).toEqual({
      id: 'video-punka'
    })
    expect(parseVideoHash('#video-punka@1@2')).toEqual({
      id: 'video-punka'
    })
  })
})

describe('isRepeatHashClick', () => {
  const page = {
    origin: 'https://x.test',
    pathname: '/sample',
    search: '',
    hash: '#video-punka@0:20'
  }
  const click = {
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    defaultPrevented: false
  }

  it('accepts a primary click on a link to the hash already shown', () => {
    expect(isRepeatHashClick(click, page, page)).toBe(true)
  })

  it('rejects another hash, path, origin or query', () => {
    expect(
      isRepeatHashClick(
        click,
        { ...page, hash: '#fn-1' },
        page
      )
    ).toBe(false)
    expect(
      isRepeatHashClick(
        click,
        { ...page, pathname: '/other' },
        page
      )
    ).toBe(false)
    expect(
      isRepeatHashClick(
        click,
        { ...page, origin: 'https://y.test' },
        page
      )
    ).toBe(false)
    expect(
      isRepeatHashClick(
        click,
        { ...page, search: '?a=1' },
        page
      )
    ).toBe(false)
  })

  it('rejects a secondary button, a modifier and a prevented click', () => {
    for (const change of [
      { button: 1 },
      { metaKey: true },
      { ctrlKey: true },
      { shiftKey: true },
      { altKey: true },
      { defaultPrevented: true }
    ])
      expect(
        isRepeatHashClick(
          { ...click, ...change },
          page,
          page
        )
      ).toBe(false)
  })
})

describe('videoTarget', () => {
  it('is the hash time when the hash names this video, else the block start', () => {
    expect(
      videoTarget(
        { id: 'video-a', seconds: 20 },
        'video-a',
        67,
        5
      )
    ).toBe(20)
    expect(
      videoTarget({ id: 'video-a' }, 'video-a', 67, 5)
    ).toBe(67)
  })

  it('resets to the block start when the hash names another video', () => {
    expect(
      videoTarget(
        { id: 'video-b', seconds: 20 },
        'video-a',
        67,
        5
      )
    ).toBe(67)
  })

  it('keeps the current target when the hash names no video', () => {
    expect(videoTarget(undefined, 'video-a', 67, 20)).toBe(
      20
    )
  })
})

describe('restoresScroll', () => {
  it('is true for a reload and back or forward only', () => {
    expect(restoresScroll('reload')).toBe(true)
    expect(restoresScroll('back_forward')).toBe(true)
    expect(restoresScroll('navigate')).toBe(false)
    expect(restoresScroll(undefined)).toBe(false)
  })
})

describe('pauseUnlessStarted', () => {
  const fakePlayer = (paused: boolean) => ({
    paused,
    pause: vi.fn()
  })

  it('pauses its own playing video when another starts', () => {
    const own = fakePlayer(false)
    pauseUnlessStarted(own, fakePlayer(false))
    expect(own.pause).toHaveBeenCalledOnce()
  })

  it('leaves its own video playing when it is the one that started', () => {
    const own = fakePlayer(false)
    pauseUnlessStarted(own, own)
    expect(own.pause).not.toHaveBeenCalled()
  })

  it('does not pause a video that is already paused', () => {
    const own = fakePlayer(true)
    pauseUnlessStarted(own, fakePlayer(false))
    expect(own.pause).not.toHaveBeenCalled()
  })
})
