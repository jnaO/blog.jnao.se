'use client'

import type { Editor } from '@tiptap/core'
import { useCallback, useRef, useState } from 'react'
import { type UploadResult, uploadImage } from './api'
import { insertFigure } from './figureInsert'

export const IMAGE_TYPES = 'image/jpeg,image/png,image/webp'

// Image uploads sharing one status and error. insertFiles uploads files one after another and inserts a figure for each, in order, at `pos` mapped through every edit made meanwhile.
export function useImageUpload(
  slug: string,
  editor: Editor | null
) {
  const [uploading, setUploading] = useState<string>()
  const [error, setError] = useState<string>()
  const busy = useRef(false)

  const insertFiles = useCallback(
    async (files: readonly File[], start: number) => {
      if (!editor || files.length === 0 || busy.current) {
        return
      }
      busy.current = true
      setError(undefined)
      let pos = start
      const map = ({
        transaction
      }: {
        transaction: {
          mapping: { map: (pos: number) => number }
        }
      }) => {
        pos = transaction.mapping.map(pos)
      }
      editor.on('transaction', map)
      try {
        for (const file of files) {
          setUploading(file.name)
          const result = await uploadImage(slug, file)
          if (editor.isDestroyed) return
          if (result.ok) {
            pos = insertFigure(editor, pos, result)
          } else {
            setError(`${file.name}: ${result.error}`)
          }
        }
        editor.view.focus()
      } finally {
        editor.off('transaction', map)
        busy.current = false
        setUploading(undefined)
      }
    },
    [editor, slug]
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
    [slug]
  )

  const clearError = useCallback(
    () => setError(undefined),
    []
  )

  return {
    uploading,
    error,
    insertFiles,
    uploadOne,
    clearError
  }
}
