'use client'

import type { Editor } from '@tiptap/core'
import {
  useCallback,
  useMemo,
  useRef,
  useState
} from 'react'
import type { Uploaded } from './api'
import {
  createUploadQueue,
  shouldRefocus
} from './uploadQueue'

type Insert<T> = (
  editor: Editor,
  pos: number,
  item: Extract<Uploaded<T>, { ok: true }>
) => number

// Uploads through createUploadQueue (uploadQueue.ts) sharing one status and error: insertFiles queues files that upload one after another, each inserted at its batch's position mapped through every edit made meanwhile. `uploading` is the file uploading now; `busy` is true while the queue or another caller runs an upload.
export function useUploadQueue<T>(
  editor: Editor | null,
  upload: (file: File) => Promise<Uploaded<T>>,
  insert: Insert<T>
) {
  const [uploading, setUploading] = useState<string>()
  const [error, setError] = useState<string>()
  const busy = useRef(false)
  const uploadNow = useRef(upload)
  uploadNow.current = upload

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
    const queue = createUploadQueue<T>({
      upload: (file) => uploadNow.current(file),
      insert: (pos, item) => insert(editor, pos, item),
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
  }, [editor, insert])

  const insertFiles = useCallback(
    (files: readonly File[], start: number) =>
      queue?.add(files, start),
    [queue]
  )

  const clearError = useCallback(
    () => setError(undefined),
    []
  )

  return {
    uploading,
    setUploading,
    error,
    setError,
    busy,
    insertFiles,
    clearError
  }
}
