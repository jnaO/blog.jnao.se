// Browser fullscreen while the viewer is open. Pure over structural
// types; Lightbox.tsx passes document and document.documentElement.

export type ViewerFullscreen =
  | 'entered'
  | 'already'
  | 'unsupported'

export type FullscreenDocument = {
  // Undefined where the Fullscreen API is missing (iPhone Safari).
  fullscreenEnabled?: boolean
  fullscreenElement: unknown
  exitFullscreen(): Promise<void>
}

export type FullscreenTarget = {
  requestFullscreen(): Promise<void>
}

// Requests fullscreen unless it is unsupported or already on. Must
// run inside a user activation.
export function enterViewerFullscreen(
  doc: FullscreenDocument,
  target: FullscreenTarget
): ViewerFullscreen {
  if (!doc.fullscreenEnabled) return 'unsupported'
  if (doc.fullscreenElement) return 'already'
  target.requestFullscreen().catch(() => undefined)
  return 'entered'
}

// Exits only a fullscreen the viewer entered, while it is still on.
export function leaveViewerFullscreen(
  doc: FullscreenDocument,
  how: ViewerFullscreen
) {
  if (how === 'entered' && doc.fullscreenElement)
    doc.exitFullscreen().catch(() => undefined)
}

// Whether a fullscreenchange closes the open viewer.
export const closesOnFullscreenChange = ({
  fullscreen,
  leaving
}: {
  fullscreen: boolean
  leaving: boolean
}) => !fullscreen && !leaving
