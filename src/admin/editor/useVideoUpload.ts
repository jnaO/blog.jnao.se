'use client'

import type { Editor } from '@tiptap/core'
import { useCallback, useRef, useState } from 'react'
import { requestPoster, uploadVideo } from './api'
import { setVideoPoster } from './figureCommands'
import { insertVideo } from './figureInsert'
import { posterPreview } from './posterPreview'
import { posterVersions } from './posterVersions'
import type { VideoPhase } from './uploadStatus'
import { useUploadQueue } from './useUploadQueue'

export const VIDEO_TYPES = 'video/*'

const fileName = (src: string) =>
  src.split('/').pop() ?? src

// Video inserts, one clip at a time (useUploadQueue): `video` is the clip publishing now and its step and progress, undefined when none is. setPoster replaces a published clip's poster frame; `poster` is that clip's file name while it runs. Both report errors in `error`.
export function useVideoUpload(
  slug: string,
  editor: Editor | null
) {
  const [phase, setPhase] = useState<VideoPhase>()
  const [poster, setPosterName] = useState<string>()
  const posterBusy = useRef(false)
  const {
    uploading,
    error,
    setError,
    insertFiles,
    clearError
  } = useUploadQueue(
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

  // Bumps the poster's display version on success, and points every block with this src at the returned poster path.
  const setPoster = useCallback(
    async (src: string, at: number) => {
      if (posterBusy.current) return
      posterBusy.current = true
      const name = fileName(src)
      setError(undefined)
      setPosterName(name)
      try {
        const result = await requestPoster(slug, src, at)
        if (!result.ok) {
          setError(`${name}: ${result.error}`)
          return
        }
        posterPreview.set(src, undefined)
        posterVersions.bump(result.poster)
        if (editor && !editor.isDestroyed)
          setVideoPoster(editor, src, result.poster)
      } finally {
        posterBusy.current = false
        setPosterName(undefined)
      }
    },
    [slug, editor, setError]
  )

  return {
    video: uploading === undefined ? undefined : phase,
    poster,
    error,
    insertFiles,
    setPoster,
    clearError
  }
}
