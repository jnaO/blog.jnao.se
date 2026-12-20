import { describe, expect, it } from 'vitest'
import {
  closesOnFullscreenChange,
  enterViewerFullscreen,
  leaveViewerFullscreen
} from './fullscreen'

const fakeDoc = ({
  enabled = true,
  element = null as unknown,
  reject = false
} = {}) => {
  const calls: string[] = []
  const doc = {
    fullscreenEnabled: enabled,
    fullscreenElement: element,
    exitFullscreen: () => {
      calls.push('exit')
      return reject
        ? Promise.reject(new Error('no'))
        : Promise.resolve()
    }
  }
  const target = {
    requestFullscreen: () => {
      calls.push('request')
      return reject
        ? Promise.reject(new Error('no'))
        : Promise.resolve()
    }
  }
  return { doc, target, calls }
}

describe('enterViewerFullscreen', () => {
  it('is unsupported, and requests nothing, without fullscreenEnabled', () => {
    const { doc, target, calls } = fakeDoc({
      enabled: false
    })
    expect(enterViewerFullscreen(doc, target)).toBe(
      'unsupported'
    )
    expect(calls).toEqual([])
  })

  it('is unsupported where fullscreenEnabled is undefined', () => {
    const { target, calls } = fakeDoc()
    const doc = {
      fullscreenElement: null,
      exitFullscreen: () => Promise.resolve()
    }
    expect(enterViewerFullscreen(doc, target)).toBe(
      'unsupported'
    )
    expect(calls).toEqual([])
  })

  it('is already, and requests nothing, while something is fullscreen', () => {
    const { doc, target, calls } = fakeDoc({ element: {} })
    expect(enterViewerFullscreen(doc, target)).toBe(
      'already'
    )
    expect(calls).toEqual([])
  })

  it('requests fullscreen and is entered otherwise', () => {
    const { doc, target, calls } = fakeDoc()
    expect(enterViewerFullscreen(doc, target)).toBe(
      'entered'
    )
    expect(calls).toEqual(['request'])
  })

  it('swallows a rejected request', async () => {
    const { doc, target } = fakeDoc({ reject: true })
    expect(enterViewerFullscreen(doc, target)).toBe(
      'entered'
    )
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
})

describe('leaveViewerFullscreen', () => {
  it('exits only after entering, and only while still fullscreen', () => {
    const still = fakeDoc({ element: {} })
    leaveViewerFullscreen(still.doc, 'entered')
    expect(still.calls).toEqual(['exit'])

    const gone = fakeDoc()
    leaveViewerFullscreen(gone.doc, 'entered')
    expect(gone.calls).toEqual([])
  })

  it('never exits a fullscreen the reader had already', () => {
    const { doc, calls } = fakeDoc({ element: {} })
    leaveViewerFullscreen(doc, 'already')
    leaveViewerFullscreen(doc, 'unsupported')
    expect(calls).toEqual([])
  })

  it('swallows a rejected exit', async () => {
    const { doc } = fakeDoc({ element: {}, reject: true })
    leaveViewerFullscreen(doc, 'entered')
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
})

describe('closesOnFullscreenChange', () => {
  it('closes when fullscreen ends and the viewer did not end it', () => {
    expect(
      closesOnFullscreenChange({
        fullscreen: false,
        leaving: false
      })
    ).toBe(true)
  })

  it('stays open on entering, or on an exit the viewer started', () => {
    expect(
      closesOnFullscreenChange({
        fullscreen: true,
        leaving: false
      })
    ).toBe(false)
    expect(
      closesOnFullscreenChange({
        fullscreen: false,
        leaving: true
      })
    ).toBe(false)
  })
})
