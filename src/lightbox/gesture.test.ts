import { describe, expect, it } from 'vitest'
import {
  AXIS_SLOP,
  backgroundOpacity,
  CONTROLS_SLOP,
  dragOffset,
  EDGE_DAMPING,
  inControlStrip,
  lockAxis,
  lockAxisOverControls,
  releaseOutcome,
  slideTransform,
  trackTransform,
  velocity
} from './gesture'

describe('lockAxis', () => {
  it('locks nothing under the slop', () => {
    expect(AXIS_SLOP).toBe(10)
    expect(lockAxis(0, 0)).toBeUndefined()
    expect(lockAxis(6, 7)).toBeUndefined()
    expect(lockAxis(-9.9, 0)).toBeUndefined()
  })

  it('locks the dominant axis from the slop on', () => {
    expect(lockAxis(10, 0)).toBe('x')
    expect(lockAxis(-12, 5)).toBe('x')
    expect(lockAxis(3, -10)).toBe('y')
    expect(lockAxis(8, 9)).toBe('y')
  })
})

describe('lockAxisOverControls', () => {
  it('locks nothing under the controls slop', () => {
    expect(CONTROLS_SLOP).toBe(24)
    expect(lockAxisOverControls(23, 0)).toBeUndefined()
    expect(lockAxisOverControls(0, -23)).toBeUndefined()
    expect(lockAxisOverControls(16, 16)).toBeUndefined()
  })

  it('locks an axis at least twice the other from the slop on', () => {
    expect(lockAxisOverControls(24, 0)).toBe('x')
    expect(lockAxisOverControls(-30, 15)).toBe('x')
    expect(lockAxisOverControls(0, 24)).toBe('y')
    expect(lockAxisOverControls(-12, -30)).toBe('y')
  })

  it('locks nothing on a diagonal', () => {
    expect(lockAxisOverControls(30, 16)).toBeUndefined()
    expect(lockAxisOverControls(-16, 30)).toBeUndefined()
    expect(lockAxisOverControls(60, 50)).toBeUndefined()
  })
})

describe('dragOffset', () => {
  it('follows the finger towards an existing neighbour', () => {
    expect(dragOffset(-80, true, true)).toBe(-80)
    expect(dragOffset(80, true, false)).toBe(80)
  })

  it('is damped past an end', () => {
    expect(EDGE_DAMPING).toBe(0.3)
    expect(dragOffset(100, false, true)).toBeCloseTo(30)
    expect(dragOffset(-100, true, false)).toBeCloseTo(-30)
  })
})

const release = (
  overrides: Partial<Parameters<typeof releaseOutcome>[0]>
) =>
  releaseOutcome({
    axis: 'x',
    dx: 0,
    dy: 0,
    vx: 0,
    vy: 0,
    width: 400,
    height: 800,
    hasPrev: true,
    hasNext: true,
    ...overrides
  })

describe('releaseOutcome', () => {
  it('stays without a locked axis', () => {
    expect(release({ axis: undefined, dx: -300 })).toBe(
      'stay'
    )
  })

  it('steps past 25% of the width', () => {
    expect(release({ dx: -101 })).toBe('next')
    expect(release({ dx: 101 })).toBe('prev')
    expect(release({ dx: -100 })).toBe('stay')
    expect(release({ dx: 99 })).toBe('stay')
  })

  it('steps on a flick faster than 0.5 px/ms in the drag direction', () => {
    expect(release({ dx: -20, vx: -0.6 })).toBe('next')
    expect(release({ dx: 20, vx: 0.6 })).toBe('prev')
    expect(release({ dx: -20, vx: -0.5 })).toBe('stay')
    expect(release({ dx: -20, vx: 0.9 })).toBe('stay')
  })

  it('stays at an end', () => {
    expect(
      release({ dx: 300, vx: 1, hasPrev: false })
    ).toBe('stay')
    expect(
      release({ dx: -300, vx: -1, hasNext: false })
    ).toBe('stay')
  })

  it('dismisses past 15% of the height, either way', () => {
    expect(release({ axis: 'y', dy: -121 })).toBe('dismiss')
    expect(release({ axis: 'y', dy: 121 })).toBe('dismiss')
    expect(release({ axis: 'y', dy: 120 })).toBe('stay')
  })

  it('dismisses on a vertical flick faster than 0.5 px/ms in the drag direction', () => {
    expect(release({ axis: 'y', dy: 20, vy: 0.6 })).toBe(
      'dismiss'
    )
    expect(release({ axis: 'y', dy: -20, vy: -0.6 })).toBe(
      'dismiss'
    )
    expect(release({ axis: 'y', dy: 20, vy: -0.9 })).toBe(
      'stay'
    )
  })

  it('reads only the locked axis', () => {
    expect(release({ axis: 'y', dx: -300, vx: -2 })).toBe(
      'stay'
    )
    expect(release({ axis: 'x', dy: 600, vy: 2 })).toBe(
      'stay'
    )
  })
})

describe('backgroundOpacity', () => {
  it('runs from 1 to 0 over half the height, either way', () => {
    expect(backgroundOpacity(0, 800)).toBe(1)
    expect(backgroundOpacity(200, 800)).toBeCloseTo(0.5)
    expect(backgroundOpacity(-200, 800)).toBeCloseTo(0.5)
    expect(backgroundOpacity(400, 800)).toBe(0)
    expect(backgroundOpacity(-900, 800)).toBe(0)
  })
})

describe('velocity', () => {
  it('measures px/ms from the oldest sample in the last 100ms', () => {
    expect(
      velocity([
        { t: 0, x: 0, y: 0 },
        { t: 150, x: 10, y: 0 },
        { t: 200, x: 40, y: -20 },
        { t: 250, x: 70, y: -40 }
      ])
    ).toEqual({ vx: 0.6, vy: -0.4 })
  })

  it('is 0 with fewer than two samples', () => {
    expect(velocity([])).toEqual({ vx: 0, vy: 0 })
    expect(velocity([{ t: 5, x: 1, y: 1 }])).toEqual({
      vx: 0,
      vy: 0
    })
  })
})

describe('inControlStrip', () => {
  const rect = { top: 100, bottom: 500 }

  it('is true within the strip at the bottom edge', () => {
    expect(inControlStrip(500, rect, 56)).toBe(true)
    expect(inControlStrip(444, rect, 56)).toBe(true)
  })

  it('is false above the strip or outside the element', () => {
    expect(inControlStrip(443, rect, 56)).toBe(false)
    expect(inControlStrip(300, rect, 56)).toBe(false)
    expect(inControlStrip(501, rect, 56)).toBe(false)
  })
})

describe('trackTransform', () => {
  it('moves the track by -100% per index on the GPU', () => {
    expect(trackTransform(0)).toBe('translate3d(0%, 0, 0)')
    expect(trackTransform(3)).toBe(
      'translate3d(-300%, 0, 0)'
    )
  })

  it('adds a drag offset in px', () => {
    expect(trackTransform(2, -40)).toBe(
      'translate3d(calc(-200% + -40px), 0, 0)'
    )
  })
})

describe('slideTransform', () => {
  it('moves a slide vertically, or not at all', () => {
    expect(slideTransform(undefined)).toBe('')
    expect(slideTransform('25px')).toBe(
      'translate3d(0, 25px, 0)'
    )
    expect(slideTransform('-100%')).toBe(
      'translate3d(0, -100%, 0)'
    )
  })
})
