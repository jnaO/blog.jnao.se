import { describe, expect, it, vi } from 'vitest'
import {
  enterFullscreen,
  exitFullscreen,
  type FullscreenVideo,
  postVideoPreload,
  startsFullscreen
} from './videoFullscreen'

const fakeVideo = (
  extra: Partial<FullscreenVideo> = {}
) => {
  const listeners: (() => void)[] = []
  const video = {
    readyState: 0,
    addEventListener: vi.fn(
      (_type: 'loadedmetadata', listener: () => void) => {
        listeners.push(listener)
      }
    ),
    ...extra,
    loadMetadata: () => {
      for (const listener of listeners.splice(0)) listener()
    }
  }
  return video
}

describe('startsFullscreen', () => {
  it.each([
    [true, true, true],
    [true, false, false],
    [false, true, false],
    [false, false, false]
  ])(
    'coarse %j, landscape %j: %j',
    (coarse, landscape, starts) => {
      expect(startsFullscreen({ coarse, landscape })).toBe(
        starts
      )
    }
  )
})

describe('enterFullscreen', () => {
  it('requests element fullscreen where the document allows it', () => {
    const requestFullscreen = vi.fn(async () => undefined)
    const webkitEnterFullscreen = vi.fn()
    const video = fakeVideo({
      requestFullscreen,
      webkitEnterFullscreen
    })
    expect(
      enterFullscreen(video, { fullscreenEnabled: true })
    ).toBe('standard')
    expect(requestFullscreen).toHaveBeenCalledOnce()
    expect(webkitEnterFullscreen).not.toHaveBeenCalled()
  })

  it('swallows a rejected request', async () => {
    const video = fakeVideo({
      requestFullscreen: () =>
        Promise.reject(new Error('denied'))
    })
    expect(
      enterFullscreen(video, { fullscreenEnabled: true })
    ).toBe('standard')
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

  it('swallows a request that throws', () => {
    const video = fakeVideo({
      requestFullscreen: () => {
        throw new TypeError('not supported')
      }
    })
    expect(
      enterFullscreen(video, { fullscreenEnabled: true })
    ).toBe('standard')
  })

  it('uses the video-only fullscreen without the Fullscreen API (iPhone)', () => {
    const webkitEnterFullscreen = vi.fn()
    const video = fakeVideo({
      requestFullscreen: vi.fn(async () => undefined),
      webkitEnterFullscreen
    })
    expect(
      enterFullscreen(video, { fullscreenEnabled: false })
    ).toBe('webkit')
    expect(webkitEnterFullscreen).toHaveBeenCalledOnce()
    expect(video.requestFullscreen).not.toHaveBeenCalled()
  })

  it('tries the video-only fullscreen again once metadata loads when it throws before', () => {
    let calls = 0
    const video = fakeVideo({
      webkitEnterFullscreen: () => {
        calls++
        if (video.readyState < 1)
          throw new DOMException(
            'not loaded',
            'InvalidStateError'
          )
      }
    })
    expect(enterFullscreen(video, {})).toBe('webkit')
    expect(calls).toBe(1)
    video.readyState = 1
    video.loadMetadata()
    expect(calls).toBe(2)
  })

  it('does not try again when it throws with metadata loaded', () => {
    const video = fakeVideo({
      readyState: 4,
      webkitEnterFullscreen: () => {
        throw new Error('no')
      }
    })
    expect(enterFullscreen(video, {})).toBe('webkit')
    expect(video.addEventListener).not.toHaveBeenCalled()
  })

  it('does nothing without either API', () => {
    expect(
      enterFullscreen(fakeVideo(), {
        fullscreenEnabled: false
      })
    ).toBeUndefined()
  })
})

describe('exitFullscreen', () => {
  it('exits element fullscreen when the video is the fullscreen element', () => {
    const video = fakeVideo()
    const exit = vi.fn(async () => undefined)
    exitFullscreen(video, {
      fullscreenElement: video,
      exitFullscreen: exit
    })
    expect(exit).toHaveBeenCalledOnce()
  })

  it('leaves another element in fullscreen alone', () => {
    const exit = vi.fn(async () => undefined)
    exitFullscreen(fakeVideo(), {
      fullscreenElement: {},
      exitFullscreen: exit
    })
    expect(exit).not.toHaveBeenCalled()
  })

  it('swallows a rejected exit', async () => {
    const video = fakeVideo()
    exitFullscreen(video, {
      fullscreenElement: video,
      exitFullscreen: () => Promise.reject(new Error('no'))
    })
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

  it('exits the video-only fullscreen while it shows (iPhone)', () => {
    const webkitExitFullscreen = vi.fn()
    exitFullscreen(
      fakeVideo({
        webkitDisplayingFullscreen: true,
        webkitExitFullscreen
      }),
      { fullscreenElement: null }
    )
    expect(webkitExitFullscreen).toHaveBeenCalledOnce()
  })

  it('does nothing for an inline video', () => {
    const webkitExitFullscreen = vi.fn()
    exitFullscreen(
      fakeVideo({
        webkitDisplayingFullscreen: false,
        webkitExitFullscreen
      }),
      { fullscreenElement: null }
    )
    expect(webkitExitFullscreen).not.toHaveBeenCalled()
  })
})

describe('postVideoPreload', () => {
  it('loads metadata on a touch device in landscape, so the tap can enter fullscreen', () => {
    expect(
      postVideoPreload({ coarse: true, landscape: true })
    ).toBe('metadata')
  })

  it.each([
    [true, false],
    [false, true],
    [false, false]
  ])(
    'loads nothing for coarse %j, landscape %j',
    (coarse, landscape) => {
      expect(postVideoPreload({ coarse, landscape })).toBe(
        'none'
      )
    }
  )
})
