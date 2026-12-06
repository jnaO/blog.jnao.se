'use client'

import type { Editor } from '@tiptap/core'
import type { ReactNode } from 'react'
import { useRef } from 'react'
import styles from './Editor.module.scss'
import { keepEditorFocus } from './FormatTools'
import { IMAGE_TYPES } from './useImageUpload'
import { VIDEO_TYPES } from './useVideoUpload'

type Props = {
  editor: Editor | null
  uploading: boolean
  onFiles: (files: File[], pos: number) => void
  publishing: boolean
  onVideos: (files: File[], pos: number) => void
  children?: ReactNode
}

// A button that opens a hidden file picker and passes the chosen files, with the selection, to onFiles.
function FilePicker({
  editor,
  label,
  title,
  accept,
  disabled,
  onFiles
}: {
  editor: Editor | null
  label: string
  title: string
  accept: string
  disabled: boolean
  onFiles: (files: File[], pos: number) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button
        type="button"
        className={styles.button}
        title={title}
        disabled={!editor || disabled}
        onMouseDown={keepEditorFocus}
        onClick={() => input.current?.click()}
      >
        {label}
      </button>
      <input
        ref={input}
        className={styles.visuallyHidden}
        type="file"
        accept={accept}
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
    </>
  )
}

// The bar's insert group: Image and Video open file pickers; the blocks go in at the selection.
export function InsertTools({
  editor,
  uploading,
  onFiles,
  publishing,
  onVideos,
  children
}: Props) {
  return (
    <div className={styles.group}>
      <FilePicker
        editor={editor}
        label="Image"
        title="Insert images (or drop or paste them)"
        accept={IMAGE_TYPES}
        disabled={uploading}
        onFiles={onFiles}
      />
      <FilePicker
        editor={editor}
        label="Video"
        title="Insert videos (or drop or paste them)"
        accept={VIDEO_TYPES}
        disabled={publishing}
        onFiles={onVideos}
      />
      {children}
    </div>
  )
}
