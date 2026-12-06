// Fullscreen for a post video started on a touch device in landscape. No imports, so client code may use it.

// Metadata is loaded from this readyState (HTMLMediaElement.HAVE_METADATA).
const HAVE_METADATA = 1

// The Fullscreen API on the element, and WebKit's video-only fullscreen (iPhone has only the latter).
export type FullscreenVideo = {
  readyState: number
  requestFullscreen?: () => Promise<void>
  webkitEnterFullscreen?: () => void
  webkitExitFullscreen?: () => void
  webkitDisplayingFullscreen?: boolean
  addEventListener(
    type: 'loadedmetadata',
    listener: () => void,
    options: { once: true }
  ): void
}

export type FullscreenDocument = {
  fullscreenEnabled?: boolean
  fullscreenElement?: unknown
  exitFullscreen?: () => Promise<void>
}

export const startsFullscreen = ({
  coarse,
  landscape
}: {
  coarse: boolean
  landscape: boolean
}) => coarse && landscape

// A post video's preload once hydrated: metadata on a touch device in landscape, where a tap enters fullscreen and webkitEnterFullscreen throws until metadata has loaded, else none (the server render's value).
export const postVideoPreload = ({
  coarse,
  landscape
}: {
  coarse: boolean
  landscape: boolean
}) => (coarse && landscape ? 'metadata' : 'none')

const ignore = () => undefined

// Requests fullscreen for the video; must run inside the user's click. A refused request is ignored. webkitEnterFullscreen throws before metadata loads, so a throw then is retried once on loadedmetadata.
export const enterFullscreen = (
  video: FullscreenVideo,
  doc: FullscreenDocument
) => {
  if (
    doc.fullscreenEnabled &&
    typeof video.requestFullscreen === 'function'
  ) {
    try {
      video.requestFullscreen().catch(ignore)
    } catch {
      // A browser that throws for an unsupported request.
    }
    return 'standard' as const
  }
  if (typeof video.webkitEnterFullscreen !== 'function')
    return undefined
  try {
    video.webkitEnterFullscreen()
  } catch {
    if (video.readyState < HAVE_METADATA)
      video.addEventListener(
        'loadedmetadata',
        () => {
          try {
            video.webkitEnterFullscreen?.()
          } catch {
            // Refused without user activation.
          }
        },
        { once: true }
      )
  }
  return 'webkit' as const
}

// Leaves fullscreen when this video is showing in it, through whichever API put it there.
export const exitFullscreen = (
  video: FullscreenVideo,
  doc: FullscreenDocument
) => {
  if (doc.fullscreenElement === video) {
    doc.exitFullscreen?.().catch(ignore)
    return
  }
  if (video.webkitDisplayingFullscreen) {
    try {
      video.webkitExitFullscreen?.()
    } catch {
      // Already inline.
    }
  }
}
