import { describe, expect, it, vi } from 'vitest'
import {
  createPosterPreview,
  previewLabel,
  previewState
} from './posterPreview'

const SRC = 'https://media.jnao.se/videos/p/a.mp4'

describe('createPosterPreview', () => {
  it('has no preview time until one is set', () => {
    expect(createPosterPreview().get(SRC)).toBeUndefined()
  })

  it('sets and clears one video’s preview time, notifying subscribers', () => {
    const preview = createPosterPreview()
    const listener = vi.fn()
    preview.subscribe(listener)
    preview.set(SRC, 12.5)
    expect(preview.get(SRC)).toBe(12.5)
    expect(
      preview.get('https://media.jnao.se/videos/p/b.mp4')
    ).toBeUndefined()
    preview.set(SRC, undefined)
    expect(preview.get(SRC)).toBeUndefined()
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('does not notify when the time is unchanged', () => {
    const preview = createPosterPreview()
    const listener = vi.fn()
    preview.set(SRC, 3)
    preview.subscribe(listener)
    preview.set(SRC, 3)
    expect(listener).not.toHaveBeenCalled()
  })

  it('stops notifying after unsubscribe', () => {
    const preview = createPosterPreview()
    const listener = vi.fn()
    preview.subscribe(listener)()
    preview.set(SRC, 1)
    expect(listener).not.toHaveBeenCalled()
  })
})

describe('clearIf', () => {
  it('clears the preview when it is still the given time', () => {
    const preview = createPosterPreview()
    preview.set(SRC, 4)
    preview.clearIf(SRC, 4)
    expect(preview.get(SRC)).toBeUndefined()
  })

  it('keeps a time typed since', () => {
    const preview = createPosterPreview()
    preview.set(SRC, 9)
    preview.clearIf(SRC, 4)
    expect(preview.get(SRC)).toBe(9)
  })
})

describe('previewLabel', () => {
  it('names the time and how to keep the frame', () => {
    expect(previewLabel(72)).toBe(
      'Preview at 1:12. Choose Set poster to keep it.'
    )
  })
})

describe('previewState', () => {
  it('is loading before any frame is reached', () => {
    expect(previewState(undefined, 5, false)).toBe(
      'loading'
    )
  })

  it('is shown once the reached time is the typed one', () => {
    expect(previewState(5, 5, false)).toBe('shown')
    expect(previewState(5.02, 5, false)).toBe('shown')
  })

  it('is loading again while a new time is being sought', () => {
    expect(previewState(5, 9, false)).toBe('loading')
  })

  it('is failed after a load error, whatever was reached', () => {
    expect(previewState(5, 5, true)).toBe('failed')
  })
})
