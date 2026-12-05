'use client'

import type { Editor } from '@tiptap/core'
import {
  useCallback,
  useMemo,
  useRef,
  useState
} from 'react'
import { type UploadResult, uploadImage } from './api'
import { insertFigure } from './figureInsert'
import {
  createUploadQueue,
  shouldRefocus
} from './uploadQueue'

export const IMAGE_TYPES = 'image/jpeg,image/png,image/webp'

// Image uploads sharing one status and error. insertFiles adds files to a queue (uploadQueue.ts) that uploads them one after another and inserts a figure for each, in order, at `pos` mapped through every edit made meanwhile. Files added while an upload runs wait their turn.
export function useImageUpload(
  slug: string,
  editor: Editor | null
) {
  const [uploading, setUploading] = useState<string>()
  const [error, setError] = useState<string>()
  const busy = useRef(false)

  const queue = useMemo(() => {
    if (!editor) return undefined
    let hadFocus = false
    const map = ({
      transaction
    }: {
      transaction: {
        mapping: { map: (pos: number) => number }
      }
    }) => queue.map((pos) => transaction.mapping.map(pos))
    const queue = createUploadQueue({
      upload: (file) => uploadImage(slug, file),
      insert: (pos, image) =>
        insertFigure(editor, pos, image),
      onFile: (name) => {
        busy.current = name !== undefined
        setUploading(name)
        if (name === undefined)
          editor.off('transaction', map)
      },
      onError: setError,
      onDone: () => {
        if (
          shouldRefocus(
            hadFocus,
            document.activeElement,
            editor.view.dom,
            document.body
          )
        ) {
          editor.view.focus()
        }
      },
      stopped: () => editor.isDestroyed
    })
    return {
      add: (files: readonly File[], pos: number) => {
        if (files.length === 0) return
        if (!queue.busy()) {
          hadFocus = editor.view.hasFocus()
          setError(undefined)
          editor.on('transaction', map)
        }
        queue.add(files, pos)
      }
    }
  }, [editor, slug])

  const insertFiles = useCallback(
    (files: readonly File[], start: number) =>
      queue?.add(files, start),
    [queue]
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
