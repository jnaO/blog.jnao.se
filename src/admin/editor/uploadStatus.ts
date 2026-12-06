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

export type UploadErrors = {
  video?: string
  image?: string
  // The error the bar shows: the most recent one still set.
  shown?: string
}

// The bar's upload errors after the video or image error changes.
export const nextUploadErrors = (
  previous: UploadErrors,
  next: { video?: string; image?: string }
): UploadErrors => {
  const { video, image } = next
  let shown = previous.shown
  if (video !== previous.video && video !== undefined)
    shown = video
  else if (image !== previous.image && image !== undefined)
    shown = image
  else if (shown !== video && shown !== image)
    shown = video ?? image
  return { video, image, shown }
}
