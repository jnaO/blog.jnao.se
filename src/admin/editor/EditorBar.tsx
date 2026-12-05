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
}

export const BAR_HEIGHT_PROPERTY = '--editor-bar-height'

const statusText = (status: SaveStatus, dirty: boolean) => {
  if (status.kind === 'saving') return 'Saving…'
  if (status.kind === 'error') return ''
  if (dirty) return 'Unsaved changes'
  return status.kind === 'saved' ? 'Saved' : ''
}

// The editor's controls, fixed to the bottom of the viewport. Sets --editor-bar-height on <html> to its own height.
export function EditorBar({
  status,
  dirty,
  onSave,
  tools,
  settings
}: Props) {
  const bar = useRef<HTMLElement>(null)

  useEffect(() => {
    const element = bar.current
    if (!element) return
    const root = document.documentElement
    const observer = new ResizeObserver(() => {
      root.style.setProperty(
        BAR_HEIGHT_PROPERTY,
        `${element.offsetHeight}px`
      )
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
      {status.kind === 'error' && (
        <p className={styles.error} role="alert">
          {status.message}
        </p>
      )}
      <div className={styles.row}>
        <div className={styles.tools}>{tools}</div>
        <p className={styles.status} role="status">
          {statusText(status, dirty)}
        </p>
        {settings}
        <button
          type="button"
          className={styles.save}
          onClick={onSave}
          disabled={status.kind === 'saving'}
          title="Save (⌘S)"
        >
          Save
        </button>
      </div>
    </section>
  )
}
