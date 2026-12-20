import { describe, expect, it } from 'vitest'
import {
  enterViewerFullscreen,
  fullscreenChange,
  lockEscape
} from './fullscreen'

const settle = () =>
  new Promise((resolve) => setTimeout(resolve, 10))

// The document's fullscreenElement follows the request, and clears a
// task after an exit; resolve settles a pending request.
const fakeDoc = ({
  enabled = true,
  element = null as unknown,
  reject = false,
  pending = false
} = {}) => {
  const calls: string[] = []
  let resolve = () => undefined as void
  const doc = {
    fullscreenEnabled: enabled,
    fullscreenElement: element,
    exitFullscreen: () => {
      calls.push('exit')
      if (reject) return Promise.reject(new Error('no'))
      return new Promise<void>((done) =>
        setTimeout(() => {
          doc.fullscreenElement = null
          done()
        }, 0)
      )
    }
  }
  const target = {
    requestFullscreen: () => {
      calls.push('request')
      if (reject) return Promise.reject(new Error('no'))
      const enter = () => {
        doc.fullscreenElement = target
      }
      if (!pending) {
        enter()
        return Promise.resolve()
      }
      return new Promise<void>((done) => {
        resolve = () => {
          enter()
          done()
        }
      })
    }
  }
  return { doc, target, calls, resolve: () => resolve() }
}

describe('enterViewerFullscreen', () => {
  it('is unsupported, and requests nothing, without fullscreenEnabled', () => {
    const { doc, target, calls } = fakeDoc({
      enabled: false
    })
    expect(enterViewerFullscreen(doc, target).how).toBe(
      'unsupported'
    )
    expect(calls).toEqual([])
  })

  it('is unsupported where fullscreenEnabled is undefined', () => {
    const { doc, target, calls } = fakeDoc()
    const { fullscreenEnabled: _, ...missing } = doc
    expect(enterViewerFullscreen(missing, target).how).toBe(
      'unsupported'
    )
    expect(calls).toEqual([])
  })

  it('is already, and requests nothing, while something is fullscreen', () => {
    const { doc, target, calls } = fakeDoc({ element: {} })
    expect(enterViewerFullscreen(doc, target).how).toBe(
      'already'
    )
    expect(calls).toEqual([])
  })

  it('requests fullscreen and is entered otherwise', () => {
    const { doc, target, calls } = fakeDoc()
    expect(enterViewerFullscreen(doc, target).how).toBe(
      'entered'
    )
    expect(calls).toEqual(['request'])
  })
})

describe('leave', () => {
  it('exits a fullscreen the viewer entered', async () => {
    const { doc, target, calls } = fakeDoc()
    enterViewerFullscreen(doc, target).leave()
    await settle()
    expect(calls).toEqual(['request', 'exit'])
    expect(doc.fullscreenElement).toBeNull()
  })

  it('exits once a request still pending at leave resolves', async () => {
    const { doc, target, calls, resolve } = fakeDoc({
      pending: true
    })
    enterViewerFullscreen(doc, target).leave()
    await settle()
    expect(calls).toEqual(['request'])
    resolve()
    await settle()
    expect(calls).toEqual(['request', 'exit'])
    expect(doc.fullscreenElement).toBeNull()
  })

  it('does not exit after a refused request, whatever is fullscreen', async () => {
    const { doc, target, calls } = fakeDoc({
      reject: true
    })
    const fullscreen = enterViewerFullscreen(doc, target)
    doc.fullscreenElement = {}
    fullscreen.leave()
    await settle()
    expect(calls).toEqual(['request'])
  })

  it('does not exit when fullscreen has already ended', async () => {
    const { doc, target, calls } = fakeDoc()
    const fullscreen = enterViewerFullscreen(doc, target)
    doc.fullscreenElement = null
    fullscreen.leave()
    await settle()
    expect(calls).toEqual(['request'])
  })

  it('exits once when left twice', async () => {
    const { doc, target, calls } = fakeDoc()
    const fullscreen = enterViewerFullscreen(doc, target)
    fullscreen.leave()
    fullscreen.leave()
    await settle()
    expect(calls).toEqual(['request', 'exit'])
  })

  it('never exits a fullscreen the reader had already', async () => {
    const { doc, target, calls } = fakeDoc({ element: {} })
    enterViewerFullscreen(doc, target).leave()
    const off = fakeDoc({ enabled: false })
    enterViewerFullscreen(off.doc, off.target).leave()
    await settle()
    expect(calls).toEqual([])
    expect(off.calls).toEqual([])
  })
})

describe('fullscreenChange', () => {
  const change = (
    overrides: Partial<
      Parameters<typeof fullscreenChange>[0]
    >
  ) =>
    fullscreenChange({
      fullscreen: false,
      leaving: false,
      videoActive: false,
      ...overrides
    })

  it('closes when fullscreen ends, the viewer did not end it and no video is active', () => {
    expect(change({})).toBe('close')
  })

  it('stops the video when fullscreen ends while a video is active', () => {
    expect(change({ videoActive: true })).toBe('stop')
  })

  it('does nothing on entering, or on an exit the viewer started', () => {
    expect(change({ fullscreen: true })).toBe('none')
    expect(
      change({ fullscreen: true, videoActive: true })
    ).toBe('none')
    expect(change({ leaving: true })).toBe('none')
    expect(
      change({ leaving: true, videoActive: true })
    ).toBe('none')
  })
})

describe('lockEscape', () => {
  const fakeKeyboard = (reject = false) => {
    const calls: unknown[] = []
    return {
      calls,
      keyboard: {
        lock: (keys: string[]) => {
          calls.push(['lock', keys])
          return reject
            ? Promise.reject(new Error('no'))
            : Promise.resolve()
        },
        unlock: () => {
          calls.push('unlock')
        }
      }
    }
  }

  it('locks Escape and unlocks on release', () => {
    const { keyboard, calls } = fakeKeyboard()
    const release = lockEscape(keyboard)
    expect(calls).toEqual([['lock', ['Escape']]])
    release()
    expect(calls).toEqual([['lock', ['Escape']], 'unlock'])
  })

  it('ignores a refused lock', async () => {
    const { keyboard, calls } = fakeKeyboard(true)
    const release = lockEscape(keyboard)
    await settle()
    release()
    expect(calls).toEqual([['lock', ['Escape']], 'unlock'])
  })

  it('does nothing without the Keyboard Lock API', () => {
    expect(() => lockEscape(undefined)()).not.toThrow()
  })
})
