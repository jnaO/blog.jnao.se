'use client'

import type { Editor } from '@tiptap/core'
import type { ReactNode } from 'react'
import { useRef } from 'react'
import styles from './Editor.module.scss'
import { keepEditorFocus } from './FormatTools'
import { IMAGE_TYPES } from './useImageUpload'

type Props = {
  editor: Editor | null
  uploading: boolean
  onFiles: (files: File[], pos: number) => void
  children?: ReactNode
}

// The bar's insert group: Image opens a file picker; the figures go in at the selection.
export function InsertTools({
  editor,
  uploading,
  onFiles,
  children
}: Props) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className={styles.group}>
      <button
        type="button"
        className={styles.button}
        title="Insert images (or drop or paste them)"
        disabled={!editor || uploading}
        onMouseDown={keepEditorFocus}
        onClick={() => input.current?.click()}
      >
        Image
      </button>
      <input
        ref={input}
        className={styles.visuallyHidden}
        type="file"
        accept={IMAGE_TYPES}
        multiple
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])]
          event.target.value = ''
          if (editor && files.length > 0) {
            onFiles(files, editor.state.selection.from)
          }
        }}
      />
      {children}
    </div>
  )
}
