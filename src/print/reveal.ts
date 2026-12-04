// Whether a print shows its clean photo. Pure; PrintedImage.tsx feeds
// it pointer and click events.

// A full fade, 0 → 1 or 1 → 0.
export const FADE_MS = 450

export type RevealState = {
  // A mouse pointer is over the image.
  over: boolean
  // Clicked, tapped or pressed clean.
  kept: boolean
}

// enter and leave come from a mouse only; toggle from any click.
export type RevealEvent = 'enter' | 'leave' | 'toggle'

export const initialReveal: RevealState = {
  over: false,
  kept: false
}

export function nextReveal(
  state: RevealState,
  event: RevealEvent
): RevealState {
  switch (event) {
    case 'enter':
      return state.over ? state : { ...state, over: true }
    case 'leave':
      return state.over ? { ...state, over: false } : state
    case 'toggle':
      return { ...state, kept: !state.kept }
  }
}

// The fade the print moves towards: 0 printed, 1 clean.
export const revealTarget = ({
  over,
  kept
}: RevealState) => (kept || over ? 1 : 0)

// Moves current towards target at 1 / FADE_MS per ms, stopping at
// target.
export function stepFade(
  current: number,
  target: number,
  elapsedMs: number
) {
  const step = Math.max(0, elapsedMs) / FADE_MS
  return current < target
    ? Math.min(target, current + step)
    : Math.max(target, current - step)
}
