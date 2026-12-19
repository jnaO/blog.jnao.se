import { describe, expect, it } from 'vitest'
import {
  easeInOut,
  FADE_MS,
  initialReveal,
  nextReveal,
  printFading,
  type RevealEvent,
  type RevealState,
  revealTarget,
  stepFade
} from './reveal'

const run = (...events: RevealEvent[]) =>
  events.reduce<RevealState>(nextReveal, initialReveal)

describe('nextReveal', () => {
  it('starts printed, not over and not kept', () => {
    expect(initialReveal).toEqual({
      over: false,
      kept: false
    })
    expect(revealTarget(initialReveal)).toBe(0)
  })

  it('is clean whatever the state when clean is set', () => {
    expect(revealTarget(initialReveal, true)).toBe(1)
    expect(revealTarget(run('enter', 'leave'), true)).toBe(
      1
    )
    expect(
      revealTarget(run('toggle', 'toggle'), true)
    ).toBe(1)
    expect(revealTarget(initialReveal, false)).toBe(0)
  })

  it('shows the clean photo while the mouse is over it', () => {
    expect(revealTarget(run('enter'))).toBe(1)
    expect(revealTarget(run('enter', 'leave'))).toBe(0)
  })

  it('keeps it clean through the leave after a click while hovering', () => {
    const state = run('enter', 'toggle', 'leave')
    expect(state).toEqual({ over: false, kept: true })
    expect(revealTarget(state)).toBe(1)
  })

  it('lets it go back to print on the next leave after a second click', () => {
    const clicked = run('enter', 'toggle', 'leave', 'enter')
    const released = run(
      'enter',
      'toggle',
      'leave',
      'enter',
      'toggle'
    )
    expect(revealTarget(clicked)).toBe(1)
    expect(revealTarget(released)).toBe(1)
    expect(
      revealTarget(nextReveal(released, 'leave'))
    ).toBe(0)
  })

  it('toggles on a tap with no hover', () => {
    expect(revealTarget(run('toggle'))).toBe(1)
    expect(revealTarget(run('toggle', 'toggle'))).toBe(0)
  })

  it('returns the same state for an event that changes nothing', () => {
    const over = run('enter')
    expect(nextReveal(over, 'enter')).toBe(over)
    expect(nextReveal(initialReveal, 'leave')).toBe(
      initialReveal
    )
  })
})

describe('stepFade', () => {
  it('runs a full fade in FADE_MS', () => {
    expect(stepFade(0, 1, FADE_MS / 2)).toBeCloseTo(0.5)
    expect(stepFade(0, 1, FADE_MS)).toBe(1)
    expect(stepFade(1, 0, FADE_MS / 4)).toBeCloseTo(0.75)
  })

  it('never overshoots the target', () => {
    expect(stepFade(0.9, 1, FADE_MS)).toBe(1)
    expect(stepFade(0.1, 0, FADE_MS)).toBe(0)
  })

  it('reverses from the current value', () => {
    expect(stepFade(0.4, 0, FADE_MS / 10)).toBeCloseTo(0.3)
  })

  it('stays put at the target or with no time elapsed', () => {
    expect(stepFade(1, 1, 16)).toBe(1)
    expect(stepFade(0.3, 1, 0)).toBe(0.3)
  })

  it('does not move backwards on a negative elapsed time', () => {
    expect(stepFade(0.3, 1, -50)).toBe(0.3)
  })
})

describe('easeInOut', () => {
  it('runs from 0 to 1 through 0.5 at the midpoint', () => {
    expect(easeInOut(0)).toBe(0)
    expect(easeInOut(0.5)).toBe(0.5)
    expect(easeInOut(1)).toBe(1)
  })

  it('starts and ends slowly, symmetric about the midpoint', () => {
    expect(easeInOut(0.25)).toBeCloseTo(0.15625)
    expect(easeInOut(0.75)).toBeCloseTo(0.84375)
  })
})

describe('revealTarget with print off', () => {
  it('is clean whatever the state', () => {
    expect(revealTarget(initialReveal, false, true)).toBe(1)
    expect(revealTarget(run('enter'), false, true)).toBe(1)
    expect(revealTarget(run('toggle'), true, true)).toBe(1)
  })

  it('returns to the state target when print is back on', () => {
    expect(revealTarget(initialReveal, false, false)).toBe(
      0
    )
    expect(revealTarget(run('toggle'), false, false)).toBe(
      1
    )
  })
})

describe('printFading', () => {
  it('is true while print is off and the fade has not reached clean', () => {
    expect(printFading(true, 0)).toBe(true)
    expect(printFading(true, 0.99)).toBe(true)
  })

  it('is false once clean, or while print is on', () => {
    expect(printFading(true, 1)).toBe(false)
    expect(printFading(false, 0.5)).toBe(false)
  })
})

describe('revealTarget with centred', () => {
  it('is clean while the image is in the centre band', () => {
    expect(
      revealTarget(initialReveal, false, false, true)
    ).toBe(1)
  })

  it('returns to the state target when it leaves the band', () => {
    expect(
      revealTarget(initialReveal, false, false, false)
    ).toBe(0)
    expect(
      revealTarget(run('enter'), false, false, false)
    ).toBe(1)
  })
})
