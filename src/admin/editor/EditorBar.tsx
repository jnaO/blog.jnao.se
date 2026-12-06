'use client'

import { type ReactNode, useEffect, useRef } from 'react'
import styles from './Editor.module.scss'
import type { SaveStatus } from './useSave'

type Props = {
  status: SaveStatus
  dirty: boolean
  onSave: () => void
  tools?: ReactNode
  settings?: ReactNode
  // The upload status line; the save status shows without one.
  uploadStatus?: string
  uploadError?: string
  // Called with the bar's height whenever it changes.
  onHeight?: (height: number) => void
}

export const BAR_HEIGHT_PROPERTY = '--editor-bar-height'

// ProseMirror's scrollMargin and scrollThreshold: pixels kept between the caret and the masthead above and the bar below.
export const scrollMargin = (barHeight: number) => ({
  top: 64,
  bottom: barHeight + 32,
  left: 0,
  right: 0
})

const statusText = (status: SaveStatus, dirty: boolean) => {
  if (status.kind === 'saving') return 'Saving…'
  if (status.kind === 'error') return ''
  if (dirty) return 'Unsaved changes'
  return status.kind === 'saved' ? 'Saved' : ''
}

// The editor's controls, fixed to the bottom of the viewport; its groups wrap onto more rows. Sets --editor-bar-height on <html> to its own height.
export function EditorBar({
  status,
  dirty,
  onSave,
  tools,
  settings,
  uploadStatus,
  uploadError,
  onHeight
}: Props) {
  const error =
    uploadError ??
    (status.kind === 'error' ? status.message : undefined)
  const bar = useRef<HTMLElement>(null)
  const heightChanged = useRef(onHeight)
  heightChanged.current = onHeight

  useEffect(() => {
    const element = bar.current
    if (!element) return
    const root = document.documentElement
    const observer = new ResizeObserver(() => {
      const height = element.offsetHeight
      root.style.setProperty(
        BAR_HEIGHT_PROPERTY,
        `${height}px`
      )
      heightChanged.current?.(height)
    })
    observer.observe(element)
    return () => {
      observer.disconnect()
      root.style.removeProperty(BAR_HEIGHT_PROPERTY)
    }
  }, [])

  return (
    <section
      ref={bar}
      className={styles.bar}
      aria-label="Editor"
    >
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.row}>
        <div className={styles.tools}>{tools}</div>
        <p className={styles.status} role="status">
          {uploadStatus ?? statusText(status, dirty)}
        </p>
        {settings}
        <button
          type="button"
          className={styles.save}
          onClick={onSave}
          disabled={!dirty || status.kind === 'saving'}
          title="Save (⌘S)"
        >
          Save
        </button>
      </div>
    </section>
  )
}
