'use client'

import { useEffect, useRef } from 'react'
import type { PostImage } from '@/posts/postFile'
import type { UploadResult } from './api'
import styles from './Editor.module.scss'
import { IMAGE_TYPES } from './useImageUpload'

type Props = {
  image: PostImage | undefined
  uploading: boolean
  onUpload: (file: File) => Promise<Uploaded | undefined>
  onChange: (
    update: (image?: PostImage) => PostImage | undefined
  ) => void
}

type Uploaded = Extract<UploadResult, { ok: true }>

// A new lead image from an upload: the alt text and caption of the image it replaces do not carry over.
export const replacedLeadImage = ({
  src,
  width,
  height
}: Uploaded): PostImage => ({ src, alt: '', width, height })

// The Post settings group for meta.image. The returned width and height are kept for layout only; saveMeta drops them.
export function LeadImageControls({
  image,
  uploading,
  onUpload,
  onChange
}: Props) {
  const input = useRef<HTMLInputElement>(null)
  const altInput = useRef<HTMLInputElement>(null)
  const focusAlt = useRef(false)
  const src = image?.src

  // Focuses the alt field once a chosen or replaced image is in.
  useEffect(() => {
    if (!src || !focusAlt.current) return
    focusAlt.current = false
    altInput.current?.focus()
  }, [src])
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
          focusAlt.current = true
          onChange(() => replacedLeadImage(uploaded))
        }}
      />
      {image && (
        <label className={styles.field}>
          Alt text
          <input
            ref={altInput}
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
