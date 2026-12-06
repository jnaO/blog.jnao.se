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

// The bar's status line for the video and the image uploading now; the video wins.
export const uploadStatusText = (
  video?: VideoPhase,
  image?: string
) => {
  if (video) return videoText(video)
  return image === undefined
    ? undefined
    : `Uploading ${image}…`
}
