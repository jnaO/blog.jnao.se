'use client'

import { useRef } from 'react'
import type { PostImage } from '@/posts/postFile'
import type { UploadResult } from './api'
import styles from './Editor.module.scss'
import { IMAGE_TYPES } from './useImageUpload'

type Props = {
  image: PostImage | undefined
  uploading: boolean
  onUpload: (
    file: File
  ) => Promise<
    Extract<UploadResult, { ok: true }> | undefined
  >
  onChange: (
    update: (image?: PostImage) => PostImage | undefined
  ) => void
}

// The Post settings group for meta.image. The returned width and height are kept for layout only; saveMeta drops them.
export function LeadImageControls({
  image,
  uploading,
  onUpload,
  onChange
}: Props) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>Lead image</legend>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.button}
          disabled={uploading}
          onClick={() => input.current?.click()}
        >
          {image ? 'Replace…' : 'Choose…'}
        </button>
        {image && (
          <button
            type="button"
            className={styles.button}
            onClick={() => onChange(() => undefined)}
          >
            Remove
          </button>
        )}
      </div>
      <input
        ref={input}
        className={styles.visuallyHidden}
        type="file"
        accept={IMAGE_TYPES}
        tabIndex={-1}
        aria-hidden="true"
        onChange={async (event) => {
          const [file] = event.target.files ?? []
          event.target.value = ''
          if (!file) return
          const uploaded = await onUpload(file)
          if (!uploaded) return
          onChange((current) => ({
            alt: current?.alt ?? '',
            ...(current?.caption === undefined
              ? {}
              : { caption: current.caption }),
            src: uploaded.src,
            width: uploaded.width,
            height: uploaded.height
          }))
        }}
      />
      {image && (
        <label className={styles.field}>
          Alt text
          <input
            className={styles.input}
            type="text"
            value={image.alt}
            onChange={(event) => {
              const alt = event.target.value
              onChange(
                (current) => current && { ...current, alt }
              )
            }}
          />
        </label>
      )}
    </fieldset>
  )
}
