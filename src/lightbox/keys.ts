// The viewer's arrow-key steps. Pure; Lightbox.tsx passes it the
// dialog's keydown.

// Focused elements whose own keyboard handling uses the arrow keys.
const ARROW_KEY_OWNERS =
  'video, audio, input, select, textarea, [contenteditable]:not([contenteditable="false"]), [role="slider"]'

const STEPS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1
}

export type StepKey = {
  key: string
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  target: { closest(selectors: string): unknown } | null
}

// The step a keydown makes, 0 for none: a bare ArrowLeft or ArrowRight
// whose target is not inside an element that owns the arrow keys.
export const keyStep = (event: StepKey) => {
  const delta = STEPS[event.key]
  if (
    !delta ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.target?.closest(ARROW_KEY_OWNERS)
  )
    return 0
  return delta
}

// What an Escape keydown does to the open viewer: 'stop' the active
// video (played, showing its controls), else 'close'; a key repeat
// does nothing.
export const escapeAction = ({
  repeat,
  videoActive
}: {
  repeat: boolean
  videoActive: boolean
}): 'ignore' | 'stop' | 'close' => {
  if (repeat) return 'ignore'
  return videoActive ? 'stop' : 'close'
}
