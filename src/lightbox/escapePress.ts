// What each Escape-related event does to the open viewer. Pure;
// Lightbox.tsx feeds it Escape keydown and keyup, a release (window
// blur or the page going hidden), a fullscreen exit the viewer did not
// start, and the dialog's cancel, with event timeStamps in ms. One Esc
// press can reach the page as a keydown, a fullscreen exit, or both in
// either order; it acts once.

export type EscapeEvent =
  | { type: 'keydown'; repeat: boolean; at: number }
  | { type: 'keyup' | 'release'; at: number }
  | { type: 'fullscreenExit'; at: number }
  | { type: 'cancel'; at: number; cancelable: boolean }

export type EscapeState = {
  // An Escape keydown has acted and neither its keyup nor a release
  // has come.
  pressed: boolean
  // When a fullscreen exit last stopped the video with no keydown yet.
  exitStopAt?: number
  // When a cancelable cancel last stopped the video.
  cancelStopAt?: number
  // When the keyup or release after the last keydown that acted came.
  releasedAt?: number
}

export type EscapeAction = 'none' | 'stop' | 'close'

// The time in ms after a fullscreen exit that stopped the video within
// which a keydown or a cancel belongs to the same press, and after an
// acting keydown's keyup or release, or a cancel that stopped the
// video, within which a fullscreen exit does.
export const ESCAPE_EXIT_WINDOW = 200

export const initialEscape: EscapeState = { pressed: false }

const within = (since: number | undefined, at: number) =>
  since !== undefined && at - since <= ESCAPE_EXIT_WINDOW

// videoActive: the current slide's video has been played and shows
// its controls.
export function escapeStep(
  state: EscapeState,
  event: EscapeEvent,
  videoActive: boolean
): { state: EscapeState; action: EscapeAction } {
  const none = (next: EscapeState = state) => ({
    state: next,
    action: 'none' as const
  })
  switch (event.type) {
    case 'keyup':
    case 'release':
      return none(
        state.pressed
          ? { pressed: false, releasedAt: event.at }
          : state
      )
    case 'keydown': {
      if (event.repeat) return none()
      const pressed = { pressed: true }
      if (within(state.exitStopAt, event.at))
        return none(pressed)
      return {
        state: pressed,
        action: videoActive ? 'stop' : 'close'
      }
    }
    case 'fullscreenExit':
      if (
        state.pressed ||
        within(state.releasedAt, event.at) ||
        within(state.cancelStopAt, event.at)
      )
        return none()
      if (!videoActive)
        return { state: initialEscape, action: 'close' }
      return {
        state: { pressed: false, exitStopAt: event.at },
        action: 'stop'
      }
    case 'cancel':
      if (!event.cancelable)
        return { state: initialEscape, action: 'close' }
      if (
        state.pressed ||
        within(state.exitStopAt, event.at)
      )
        return none()
      if (!videoActive)
        return { state: initialEscape, action: 'close' }
      return {
        state: { ...state, cancelStopAt: event.at },
        action: 'stop'
      }
  }
}
