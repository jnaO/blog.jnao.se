'use client'

import type { Editor } from '@tiptap/core'
import { useState } from 'react'
import { uploadVideo } from './api'
import { insertVideo } from './figureInsert'
import type { VideoPhase } from './uploadStatus'
import { useUploadQueue } from './useUploadQueue'

export const VIDEO_TYPES = 'video/*'

// Video inserts, one clip at a time (useUploadQueue): `video` is the clip publishing now and its step and progress, undefined when none is.
export function useVideoUpload(
  slug: string,
  editor: Editor | null
) {
  const [phase, setPhase] = useState<VideoPhase>()
  const { uploading, error, insertFiles, clearError } =
    useUploadQueue(
      editor,
      (file) => {
        setPhase({ name: file.name })
        return uploadVideo(slug, file, (event) =>
          setPhase((current) =>
            current && 'step' in event
              ? { ...current, step: event.step }
              : current && { ...current, ...event }
          )
        )
      },
      insertVideo
    )
  return {
    video: uploading === undefined ? undefined : phase,
    error,
    insertFiles,
    clearError
  }
}
