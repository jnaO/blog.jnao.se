// The viewer's touch and pen drag rules. Pure; useSwipe.ts feeds it
// pointer positions in px and times in ms.

export type Axis = 'x' | 'y'

export type Outcome = 'prev' | 'next' | 'dismiss' | 'stay'

// Travel in px before a drag locks to an axis.
export const AXIS_SLOP = 10
// Travel in px along the locked axis before a drag that starts on a
// video showing its controls locks.
export const CONTROLS_SLOP = 24
// The height in px of the native control strip at the bottom of a
// <video>.
export const CONTROL_STRIP = 56
// The share of a drag kept past the first or last image.
export const EDGE_DAMPING = 0.3
// Share of the width that steps, and of the height that dismisses.
export const STEP_DISTANCE = 0.25
export const DISMISS_DISTANCE = 0.15
// px/ms in the drag's direction.
export const FLICK_SPEED = 0.5
// The span of samples velocity reads, in ms.
export const VELOCITY_WINDOW = 100

// The dominant axis once the travel reaches AXIS_SLOP; ties lock x.
export function lockAxis(
  dx: number,
  dy: number
): Axis | undefined {
  if (Math.hypot(dx, dy) < AXIS_SLOP) return undefined
  return Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y'
}

// The track's horizontal offset for a drag of dx: 1:1 towards an
// existing neighbour, EDGE_DAMPING past an end.
export function dragOffset(
  dx: number,
  hasPrev: boolean,
  hasNext: boolean
): number {
  const open = dx > 0 ? hasPrev : hasNext
  return open ? dx : dx * EDGE_DAMPING
}

const passes = (
  distance: number,
  speed: number,
  limit: number
) =>
  Math.abs(distance) > limit ||
  (Math.sign(speed) === Math.sign(distance) &&
    Math.abs(speed) > FLICK_SPEED)

export function releaseOutcome({
  axis,
  dx,
  dy,
  vx,
  vy,
  width,
  height,
  hasPrev,
  hasNext
}: {
  axis: Axis | undefined
  dx: number
  dy: number
  vx: number
  vy: number
  width: number
  height: number
  hasPrev: boolean
  hasNext: boolean
}): Outcome {
  if (axis === 'y')
    return passes(dy, vy, DISMISS_DISTANCE * height)
      ? 'dismiss'
      : 'stay'
  if (
    axis !== 'x' ||
    !passes(dx, vx, STEP_DISTANCE * width)
  )
    return 'stay'
  if (dx < 0) return hasNext ? 'next' : 'stay'
  if (dx > 0) return hasPrev ? 'prev' : 'stay'
  return 'stay'
}

// The --paper layer's opacity during a vertical drag: 1 at rest, 0 at
// half the height either way.
export const backgroundOpacity = (
  dy: number,
  height: number
) => Math.max(0, 1 - Math.abs(dy) / (height / 2))

export type Sample = { t: number; x: number; y: number }

// px/ms from the oldest sample within VELOCITY_WINDOW of the last.
export function velocity(samples: readonly Sample[]): {
  vx: number
  vy: number
} {
  const last = samples[samples.length - 1]
  const first = samples.find(
    (sample) => last && last.t - sample.t <= VELOCITY_WINDOW
  )
  if (!last || !first || last.t === first.t)
    return { vx: 0, vy: 0 }
  const dt = last.t - first.t
  return {
    vx: (last.x - first.x) / dt,
    vy: (last.y - first.y) / dt
  }
}

// lockAxis for a drag that starts on a video showing its controls: an
// axis locks once its travel reaches CONTROLS_SLOP and is at least
// twice the other's.
export function lockAxisOverControls(
  dx: number,
  dy: number
): Axis | undefined {
  const x = Math.abs(dx)
  const y = Math.abs(dy)
  if (x >= CONTROLS_SLOP && x >= 2 * y) return 'x'
  if (y >= CONTROLS_SLOP && y >= 2 * x) return 'y'
  return undefined
}

// Whether a pointer at clientY is within strip px of the element's
// bottom edge.
export const inControlStrip = (
  clientY: number,
  rect: { top: number; bottom: number },
  strip: number
) =>
  clientY <= rect.bottom && clientY >= rect.bottom - strip

// The track's transform at index, plus a drag offset in px. Lightbox
// renders it and its drag path writes it straight to the element.
export const trackTransform = (
  index: number,
  offset = 0
) =>
  offset
    ? `translate3d(calc(${-index * 100}% + ${offset}px), 0, 0)`
    : `translate3d(${-index * 100}%, 0, 0)`

// A slide's vertical move, or '' for none.
export const slideTransform = (
  offsetY: string | undefined
) => (offsetY ? `translate3d(0, ${offsetY}, 0)` : '')
