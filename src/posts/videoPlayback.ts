// Metadata is loaded from this readyState (HTMLMediaElement.HAVE_METADATA).
const HAVE_METADATA = 1

export type SeekableMedia = {
  currentTime: number
  readonly readyState: number
  addEventListener(
    type: 'loadedmetadata',
    listener: () => void,
    options: { once: true }
  ): void
}

// Before metadata a set time is only a default playback start position, which a target of 0 does not survive: the media's #t= start applies, and currentTime reads 0 before and after a set of 0. The same time is set again once metadata arrives.
export const seekVideo = (
  media: SeekableMedia,
  seconds: number
) => {
  const early = media.readyState < HAVE_METADATA
  if (!early && media.currentTime === seconds) return
  media.currentTime = seconds
  if (!early) return
  media.addEventListener(
    'loadedmetadata',
    () => {
      if (media.currentTime !== seconds)
        media.currentTime = seconds
    },
    { once: true }
  )
}
