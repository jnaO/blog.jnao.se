// Whether the masthead bar is shown. Pure; ChromeBar.tsx feeds it
// DOM events.

export const IDLE_MS = 2000
export const SCROLL_SLOP = 8

export type ChromeMode = 'cursor' | 'touch'

export type ChromeState = {
  shown: boolean
  mode: ChromeMode
  // The last scroll position, clamped by the caller to
  // [0, max scroll].
  y: number
  // The scroll position where the current scroll direction began.
  anchor: number
  overBar: boolean
}

export type ChromeEvent =
  | { type: 'scroll'; y: number }
  | { type: 'pointer'; overBar: boolean }
  | { type: 'idle' }
  | { type: 'leave' }
  | { type: 'mode'; mode: ChromeMode }

export function initialChrome(
  mode: ChromeMode,
  y = 0
): ChromeState {
  return { shown: true, mode, y, anchor: y, overBar: false }
}

// top: the bar height in px. At y <= top the bar is always shown.
export function nextChrome(
  state: ChromeState,
  event: ChromeEvent,
  top: number
): ChromeState {
  switch (event.type) {
    case 'scroll':
      return scrolled(state, event.y, top)
    case 'pointer':
      if (state.mode !== 'cursor') return state
      return {
        ...state,
        shown: true,
        overBar: event.overBar
      }
    case 'idle':
      if (state.mode !== 'cursor') return state
      return state.y > top && !state.overBar
        ? { ...state, shown: false }
        : state
    case 'leave':
      return { ...state, overBar: false }
    case 'mode':
      return {
        ...state,
        mode: event.mode,
        anchor: state.y,
        overBar: false
      }
  }
}

function scrolled(
  state: ChromeState,
  y: number,
  top: number
): ChromeState {
  const step = y - state.y
  const travelled = state.y - state.anchor
  const turned =
    step !== 0 && Math.sign(step) !== Math.sign(travelled)
  const anchor = turned ? state.y : state.anchor
  const next = { ...state, y, anchor }
  if (y <= top) return { ...next, shown: true }
  if (state.mode === 'cursor')
    return state.overBar ? next : { ...next, shown: false }
  const travel = y - anchor
  if (travel <= -SCROLL_SLOP)
    return { ...next, shown: true }
  if (travel >= SCROLL_SLOP)
    return { ...next, shown: false }
  return next
}
