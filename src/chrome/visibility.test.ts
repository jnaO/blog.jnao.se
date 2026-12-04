import { describe, expect, it } from 'vitest'
import {
  type ChromeEvent,
  type ChromeMode,
  type ChromeState,
  IDLE_MS,
  initialChrome,
  nextChrome,
  SCROLL_SLOP
} from './visibility'

const TOP = 40

function run(
  mode: ChromeMode,
  events: ChromeEvent[],
  from: ChromeState = initialChrome(mode)
) {
  return events.reduce(
    (state, event) => nextChrome(state, event, TOP),
    from
  )
}

const scroll = (y: number): ChromeEvent => ({
  type: 'scroll',
  y
})
const pointer = (overBar = false): ChromeEvent => ({
  type: 'pointer',
  overBar
})
const idle: ChromeEvent = { type: 'idle' }

describe('constants', () => {
  it('idles after 2s and needs 8px of touch scrolling', () => {
    expect(IDLE_MS).toBe(2000)
    expect(SCROLL_SLOP).toBe(8)
  })
})

describe('initialChrome', () => {
  it('starts shown at the top with the pointer off the bar', () => {
    expect(initialChrome('touch')).toMatchObject({
      shown: true,
      mode: 'touch',
      y: 0,
      overBar: false
    })
  })
})

describe.each(['cursor', 'touch'] as const)(
  'at the top, in %s mode',
  (mode) => {
    it('stays shown for a first small scroll within top', () => {
      expect(
        run(mode, [scroll(10), scroll(TOP)]).shown
      ).toBe(true)
    })

    it('shows again on returning to the top', () => {
      const hidden = run(mode, [scroll(200), scroll(400)])
      expect(hidden.shown).toBe(false)
      expect(run(mode, [scroll(TOP)], hidden).shown).toBe(
        true
      )
    })

    it('does not hide on idle at the top', () => {
      expect(run(mode, [scroll(20), idle]).shown).toBe(true)
    })
  }
)

describe('cursor mode', () => {
  it('hides on a scroll past top', () => {
    expect(run('cursor', [scroll(TOP + 1)]).shown).toBe(
      false
    )
  })

  it('hides on scrolling up past top too', () => {
    const state = run('cursor', [
      scroll(800),
      pointer(),
      scroll(700)
    ])
    expect(state.shown).toBe(false)
  })

  it('shows on pointer movement', () => {
    expect(
      run('cursor', [scroll(500), pointer()]).shown
    ).toBe(true)
  })

  it('hides on idle past top', () => {
    expect(
      run('cursor', [scroll(500), pointer(), idle]).shown
    ).toBe(false)
  })

  it('stays shown on idle while the pointer is over the bar', () => {
    const state = run('cursor', [
      scroll(500),
      pointer(true),
      idle
    ])
    expect(state.shown).toBe(true)
  })

  it('stays shown on scroll-down then idle while over the bar', () => {
    const state = run('cursor', [
      pointer(true),
      scroll(300),
      scroll(600),
      idle
    ])
    expect(state.shown).toBe(true)
  })

  it('hides on idle once the pointer leaves the bar', () => {
    const state = run('cursor', [
      scroll(500),
      pointer(true),
      pointer(false),
      idle
    ])
    expect(state.shown).toBe(false)
  })

  it('records the pointer over the bar', () => {
    expect(run('cursor', [pointer(true)]).overBar).toBe(
      true
    )
  })
})

describe('leave event', () => {
  it('clears overBar and keeps the bar as it was', () => {
    const state = run('cursor', [
      scroll(500),
      pointer(true),
      { type: 'leave' }
    ])
    expect(state.overBar).toBe(false)
    expect(state.shown).toBe(true)
  })

  it('lets idle hide the bar after the pointer left from over it', () => {
    const state = run('cursor', [
      scroll(500),
      pointer(true),
      { type: 'leave' },
      idle
    ])
    expect(state.shown).toBe(false)
  })

  it('lets a scroll hide the bar after the pointer left from over it', () => {
    const state = run('cursor', [
      scroll(500),
      pointer(true),
      { type: 'leave' },
      scroll(700)
    ])
    expect(state.shown).toBe(false)
  })
})

describe('touch mode', () => {
  it('hides on scrolling down by the slop', () => {
    expect(
      run('touch', [scroll(100), scroll(100 + SCROLL_SLOP)])
        .shown
    ).toBe(false)
  })

  it('stays hidden on a scroll up shorter than the slop', () => {
    const state = run('touch', [
      scroll(300),
      scroll(400),
      scroll(400 - SCROLL_SLOP + 1)
    ])
    expect(state.shown).toBe(false)
  })

  it('shows on scrolling up by the slop', () => {
    const state = run('touch', [
      scroll(300),
      scroll(400),
      scroll(400 - SCROLL_SLOP)
    ])
    expect(state.shown).toBe(true)
  })

  it('reveals slow 3px steps up after 8px', () => {
    const hidden = run('touch', [scroll(300), scroll(400)])
    const steps = [397, 394]
    expect(
      run('touch', steps.map(scroll), hidden).shown
    ).toBe(false)
    expect(
      run('touch', [...steps, 391].map(scroll), hidden)
        .shown
    ).toBe(true)
  })

  it('hides on slow 3px steps down after 8px', () => {
    const shown = run('touch', [scroll(400), scroll(300)])
    expect(shown.shown).toBe(true)
    expect(
      run('touch', [303, 306].map(scroll), shown).shown
    ).toBe(true)
    expect(
      run('touch', [303, 306, 309].map(scroll), shown).shown
    ).toBe(false)
  })

  it('counts from the last direction change', () => {
    const state = run('touch', [
      scroll(300),
      scroll(400),
      scroll(395),
      scroll(398),
      scroll(393)
    ])
    expect(state.shown).toBe(false)
  })

  it('does not reveal on a clamped bounce at the bottom', () => {
    const max = 2000
    const state = run('touch', [
      scroll(1500),
      scroll(max),
      scroll(max),
      scroll(max),
      scroll(max)
    ])
    expect(state.shown).toBe(false)
  })

  it('ignores pointer and idle events', () => {
    const hidden = run('touch', [scroll(300), scroll(400)])
    expect(run('touch', [pointer()], hidden)).toEqual(
      hidden
    )
    const shown = run('touch', [scroll(400), scroll(300)])
    expect(run('touch', [idle], shown)).toEqual(shown)
  })
})

describe('mode event', () => {
  it('switches the mode and keeps the bar as it was', () => {
    const hidden = run('cursor', [scroll(500)])
    const state = run(
      'cursor',
      [{ type: 'mode', mode: 'touch' }],
      hidden
    )
    expect(state.mode).toBe('touch')
    expect(state.shown).toBe(false)
  })

  it('clears overBar', () => {
    const state = run('cursor', [
      pointer(true),
      { type: 'mode', mode: 'touch' }
    ])
    expect(state.overBar).toBe(false)
  })

  it('in touch mode, counts scrolling from the switch', () => {
    const state = run('cursor', [
      scroll(500),
      pointer(),
      { type: 'mode', mode: 'touch' },
      scroll(500 + SCROLL_SLOP)
    ])
    expect(state.shown).toBe(false)
  })
})
