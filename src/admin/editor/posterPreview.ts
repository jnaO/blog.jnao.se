import { formatClock } from '@/lib/clock'

// The poster time the author is typing for each video, keyed by src; VideoView shows that frame of the published file.
export const createPosterPreview = () => {
  const times = new Map<string, number>()
  const listeners = new Set<() => void>()
  return {
    get: (src: string) => times.get(src),
    set(src: string, seconds: number | undefined) {
      if (times.get(src) === seconds) return
      if (seconds === undefined) times.delete(src)
      else times.set(src, seconds)
      for (const listener of listeners) listener()
    },
    // Clears the preview only while it is still `seconds`.
    clearIf(src: string, seconds: number) {
      if (times.get(src) === seconds)
        this.set(src, undefined)
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    }
  }
}

// The one store PosterField writes and VideoView reads.
export const posterPreview = createPosterPreview()

export const previewLabel = (seconds: number) =>
  `Preview at ${formatClock(seconds, 'floor')}. Choose Set poster to keep it.`
