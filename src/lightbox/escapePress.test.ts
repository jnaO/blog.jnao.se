import { describe, expect, it } from 'vitest'
import {
  ESCAPE_EXIT_WINDOW,
  type EscapeEvent,
  type EscapeState,
  escapeStep,
  initialEscape
} from './escapePress'

// Runs events through escapeStep the way Lightbox does: a 'stop'
// makes the video inactive, a 'close' closes the viewer.
const run = (events: EscapeEvent[], active = true) => {
  let state: EscapeState = initialEscape
  let videoActive = active
  let open = true
  const actions: string[] = []
  for (const event of events) {
    const step = escapeStep(state, event, videoActive)
    state = step.state
    actions.push(step.action)
    if (step.action === 'stop') videoActive = false
    if (step.action === 'close') open = false
  }
  return { actions, videoActive, open, state }
}

const down = (at: number, repeat = false): EscapeEvent => ({
  type: 'keydown',
  repeat,
  at
})
const up = (at: number): EscapeEvent => ({
  type: 'keyup',
  at
})
const release = (at: number): EscapeEvent => ({
  type: 'release',
  at
})
const exit = (at: number): EscapeEvent => ({
  type: 'fullscreenExit',
  at
})
const cancel = (
  at = 0,
  cancelable = true
): EscapeEvent => ({
  type: 'cancel',
  at,
  cancelable
})

describe('escapeStep: one Esc press on an active video', () => {
  it('stops the video when the lock holds (keydown only)', () => {
    expect(run([down(0), up(100)])).toMatchObject({
      actions: ['stop', 'none'],
      videoActive: false,
      open: true
    })
  })

  it('stops once for keydown then fullscreen exit', () => {
    expect(run([down(0), exit(16), up(100)])).toMatchObject(
      {
        actions: ['stop', 'none', 'none'],
        open: true
      }
    )
  })

  it('stops once for fullscreen exit then keydown', () => {
    expect(run([exit(0), down(16), up(100)])).toMatchObject(
      {
        actions: ['stop', 'none', 'none'],
        open: true
      }
    )
  })

  // Real Chrome, 2026-12-20: keydown 8765, keyup 8842, fullscreenchange
  // to none 8862, then the dialog's close.
  it('stops once for keydown, keyup, then fullscreen exit', () => {
    expect(
      run([down(8765), up(8842), exit(8862)])
    ).toMatchObject({
      actions: ['stop', 'none', 'none'],
      videoActive: false,
      open: true
    })
  })

  it('closes on a fullscreen exit long after the press', () => {
    expect(
      run([
        down(0),
        up(80),
        exit(80 + ESCAPE_EXIT_WINDOW + 1)
      ])
    ).toMatchObject({
      actions: ['stop', 'none', 'close'],
      open: false
    })
  })

  it('stops on a fullscreen exit with no key event (lock refused)', () => {
    expect(run([exit(0)])).toMatchObject({
      actions: ['stop'],
      open: true
    })
  })

  it('swallows a cancel after the stop', () => {
    expect(
      run([down(0), cancel(10), up(100)])
    ).toMatchObject({
      actions: ['stop', 'none', 'none'],
      open: true
    })
    expect(
      run([exit(0), down(16), cancel(20), up(100)])
    ).toMatchObject({
      actions: ['stop', 'none', 'none', 'none'],
      open: true
    })
  })

  it('ignores key repeats while Esc is held', () => {
    expect(
      run([
        down(0),
        down(500, true),
        exit(600),
        down(530, true),
        up(700)
      ])
    ).toMatchObject({
      actions: ['stop', 'none', 'none', 'none', 'none'],
      open: true
    })
  })
})

describe('escapeStep: a press whose keyup never comes', () => {
  // Cmd+Esc on macOS, or focus lost mid-press.
  it('acts on the next non-repeat keydown', () => {
    expect(run([down(0), down(2000)])).toMatchObject({
      actions: ['stop', 'close'],
      open: false
    })
  })

  it('still ignores a repeat after the lost keyup', () => {
    expect(run([down(0), down(500, true)])).toMatchObject({
      actions: ['stop', 'none'],
      open: true
    })
  })

  it('acts on a fullscreen exit or cancel after a release', () => {
    expect(
      run([
        down(0),
        release(1000),
        exit(1000 + ESCAPE_EXIT_WINDOW + 1)
      ])
    ).toMatchObject({
      actions: ['stop', 'none', 'close'],
      open: false
    })
    expect(
      run([down(0), release(1000), cancel(2000)])
    ).toMatchObject({
      actions: ['stop', 'none', 'close'],
      open: false
    })
  })

  it('treats a fullscreen exit right after a release as the same press', () => {
    expect(
      run([down(0), release(1000), exit(1016)])
    ).toMatchObject({
      actions: ['stop', 'none', 'none'],
      open: true
    })
  })
})

describe('escapeStep: the next Esc press', () => {
  it('closes after a stop by keydown', () => {
    expect(
      run([down(0), up(100), down(2000)])
    ).toMatchObject({
      actions: ['stop', 'none', 'close'],
      open: false
    })
  })

  it('closes after a stop by keydown and fullscreen exit', () => {
    expect(
      run([down(0), exit(16), up(100), down(2000)])
    ).toMatchObject({
      actions: ['stop', 'none', 'none', 'close'],
      open: false
    })
  })

  it('closes after a stop by fullscreen exit with no key event', () => {
    expect(
      run([exit(0), down(ESCAPE_EXIT_WINDOW + 1)])
    ).toMatchObject({
      actions: ['stop', 'close'],
      open: false
    })
  })

  it('closes when no video is active', () => {
    expect(run([down(0)], false)).toMatchObject({
      actions: ['close'],
      open: false
    })
    expect(run([exit(0)], false)).toMatchObject({
      actions: ['close'],
      open: false
    })
    expect(run([cancel()], false)).toMatchObject({
      actions: ['close'],
      open: false
    })
  })
})

describe('escapeStep: cancel from another close request', () => {
  it('stops an active video when cancelable', () => {
    expect(run([cancel()])).toMatchObject({
      actions: ['stop'],
      open: true
    })
  })

  it('is swallowed right after a fullscreen exit stopped the video, and acts later', () => {
    expect(run([exit(0), cancel(16)])).toMatchObject({
      actions: ['stop', 'none'],
      open: true
    })
    expect(
      run([exit(0), cancel(ESCAPE_EXIT_WINDOW + 1)])
    ).toMatchObject({
      actions: ['stop', 'close'],
      open: false
    })
  })

  // Android back gesture: a cancelable cancel and a fullscreen exit,
  // in either order.
  it('stops once for cancel then fullscreen exit', () => {
    expect(run([cancel(0), exit(16)])).toMatchObject({
      actions: ['stop', 'none'],
      videoActive: false,
      open: true
    })
  })

  it('stops once for fullscreen exit then cancel', () => {
    expect(run([exit(0), cancel(16)])).toMatchObject({
      actions: ['stop', 'none'],
      videoActive: false,
      open: true
    })
  })

  it('closes on a fullscreen exit long after a cancel stopped the video', () => {
    expect(
      run([cancel(0), exit(ESCAPE_EXIT_WINDOW + 1)])
    ).toMatchObject({
      actions: ['stop', 'close'],
      open: false
    })
  })

  it('closes on the next cancel after a cancel stopped the video', () => {
    expect(run([cancel(0), cancel(16)])).toMatchObject({
      actions: ['stop', 'close'],
      open: false
    })
  })

  it('closes when not cancelable', () => {
    expect(run([cancel(0, false)])).toMatchObject({
      actions: ['close'],
      open: false
    })
  })
})
