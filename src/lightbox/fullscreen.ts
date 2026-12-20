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

// What a fullscreenchange does to the open viewer: 'stop' the active
// video (played, showing its controls) or 'close' the viewer when
// fullscreen ends and the viewer did not end it.
export const fullscreenChange = ({
  fullscreen,
  leaving,
  videoActive
}: {
  fullscreen: boolean
  leaving: boolean
  videoActive: boolean
}): 'none' | 'stop' | 'close' => {
  if (fullscreen || leaving) return 'none'
  return videoActive ? 'stop' : 'close'
}

// The Keyboard Lock API (Chromium); absent from lib.dom.d.ts.
export type KeyboardLock = {
  lock(keyCodes: string[]): Promise<void>
  unlock(): void
}

// Sends Escape to the page while the document is fullscreen, until the
// returned release runs. A refused lock is ignored.
export function lockEscape(
  keyboard: KeyboardLock | undefined
): () => void {
  if (!keyboard) return ignore
  keyboard.lock(['Escape']).catch(ignore)
  return () => keyboard.unlock()
}
