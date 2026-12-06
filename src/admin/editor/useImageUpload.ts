'use client'

import type { Editor } from '@tiptap/core'
import { useCallback } from 'react'
import { type UploadResult, uploadImage } from './api'
import { insertFigure } from './figureInsert'
import { useUploadQueue } from './useUploadQueue'

export const IMAGE_TYPES = 'image/jpeg,image/png,image/webp'

// Image uploads sharing one status and error: insertFiles queues figures (useUploadQueue), uploadOne uploads the lead image.
export function useImageUpload(
  slug: string,
  editor: Editor | null
) {
  const {
    uploading,
    setUploading,
    error,
    setError,
    busy,
    insertFiles,
    clearError
  } = useUploadQueue(
    editor,
    (file) => uploadImage(slug, file),
    insertFigure
  )

  // Returns the uploaded image, or undefined after a failure (reported in `error`) or while another upload runs.
  const uploadOne = useCallback(
    async (file: File) => {
      if (busy.current) return undefined
      busy.current = true
      setError(undefined)
      setUploading(file.name)
      let result: UploadResult
      try {
        result = await uploadImage(slug, file)
      } finally {
        busy.current = false
        setUploading(undefined)
      }
      if (result.ok) return result
      setError(`${file.name}: ${result.error}`)
      return undefined
    },
    [slug, busy, setError, setUploading]
  )

  return {
    uploading,
    error,
    insertFiles,
    uploadOne,
    clearError
  }
}
