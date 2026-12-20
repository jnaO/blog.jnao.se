// Browser fullscreen while the viewer is open. Pure over structural
// types; Lightbox.tsx passes document and document.documentElement.

export type ViewerFullscreen = {
  how: 'entered' | 'already' | 'unsupported'
  // Exits a fullscreen the viewer entered, once its request settles;
  // only the first call acts.
  leave(): void
}

export type FullscreenDocument = {
  // Undefined where the Fullscreen API is missing (iPhone Safari).
  fullscreenEnabled?: boolean
  fullscreenElement: unknown
  exitFullscreen(): Promise<void>
}

export type FullscreenTarget = {
  requestFullscreen(): Promise<void>
}

const ignore = () => undefined

// Requests fullscreen unless it is unsupported or already on. Must
// run inside a user activation.
export function enterViewerFullscreen(
  doc: FullscreenDocument,
  target: FullscreenTarget
): ViewerFullscreen {
  if (!doc.fullscreenEnabled)
    return { how: 'unsupported', leave: ignore }
  if (doc.fullscreenElement)
    return { how: 'already', leave: ignore }
  const entered = target.requestFullscreen().then(
    () => true,
    () => false
  )
  let left = false
  return {
    how: 'entered',
    leave() {
      if (left) return
      left = true
      entered.then((on) => {
        if (on && doc.fullscreenElement)
          doc.exitFullscreen().catch(ignore)
      })
    }
  }
}

// What document.fullscreenElement is: nothing, the viewer's own
// fullscreen (the document element, or what the reader had), or a
// viewer video.
export type FullscreenHolder = 'none' | 'viewer' | 'video'

// Whether a fullscreenchange closes the open viewer: only the end of
// the viewer's own fullscreen that the viewer did not start does.
export const closesOnFullscreenChange = ({
  was,
  now,
  leaving
}: {
  was: FullscreenHolder
  now: FullscreenHolder
  leaving: boolean
}) => was === 'viewer' && now === 'none' && !leaving
