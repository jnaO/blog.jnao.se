import type { VideoProgress } from './api'

export type VideoPhase = {
  name: string
  step?: Extract<VideoProgress, { step: unknown }>['step']
  progress?: number
}

const videoText = ({
  name,
  step,
  progress
}: VideoPhase) => {
  if (step === undefined) return `Sending ${name}…`
  if (step === 'upload') return `Uploading ${name}…`
  return progress === undefined
    ? `Encoding ${name}…`
    : `Encoding ${name}… ${Math.round(progress * 100)}%`
}

// The bar's status line for the clip publishing, the image uploading and the clip whose poster is being made now, in that order of precedence.
export const uploadStatusText = (
  video?: VideoPhase,
  image?: string,
  poster?: string
) => {
  if (video) return videoText(video)
  if (image !== undefined) return `Uploading ${image}…`
  return poster === undefined
    ? undefined
    : `Making the poster for ${poster}…`
}
