'use client'

import type { Editor } from '@tiptap/core'
import type { EditorState } from '@tiptap/pm/state'
import { useEditorState } from '@tiptap/react'
import { useState } from 'react'
import {
  FIGURE_FLOATS,
  FIGURE_SIZES,
  type FigureFloat,
  type FigureSize
} from '@/posts/nodes/figure'
import {
  clockFieldText,
  readClockField
} from './clockField'
import styles from './Editor.module.scss'
import { keepEditorFocus } from './FormatTools'
import {
  figureAt,
  removeFigure,
  setFigureAttrs
} from './figureCommands'

const SIZE_LABELS: Record<FigureSize, string> = {
  column: 'Column',
  wide: 'Wide',
  full: 'Full'
}

const FLOAT_LABELS: Record<FigureFloat, string> = {
  none: 'No float',
  left: 'Float left',
  right: 'Float right'
}

export type SelectedFigure = {
  kind: 'figure' | 'video'
  pos: number
  size: FigureSize
  float: FigureFloat
  alt: string
  start: number
}

// The bar's view of figureAt's figure or video; null without one.
export const selectedFigure = (
  state: EditorState
): SelectedFigure | null => {
  const found = figureAt(state)
  if (!found) return null
  const { size, float, alt, start } = found.node.attrs
  return {
    kind:
      found.node.type.name === 'video' ? 'video' : 'figure',
    pos: found.pos,
    size,
    float,
    alt,
    start: start ?? 0
  }
}

// The bar's figure group, shown while a figure or video is selected or holds the caret.
export function FigureTools({
  editor
}: {
  editor: Editor | null
}) {
  const figure = useEditorState({
    editor,
    selector: ({ editor }) =>
      editor && selectedFigure(editor.state)
  })
  if (!editor || !figure) return null
  return <FigureGroup editor={editor} figure={figure} />
}

// Floats are offered for column and wide sizes only (ARCHITECTURE.md, Post page).
export function FigureGroup({
  editor,
  figure
}: {
  editor: Editor
  figure: SelectedFigure
}) {
  return (
    <fieldset
      className={`${styles.group} ${styles.fieldset}`}
    >
      <legend className={styles.visuallyHidden}>
        {figure.kind === 'video' ? 'Video' : 'Figure'}
      </legend>
      {FIGURE_SIZES.map((size) => (
        <button
          key={size}
          type="button"
          className={styles.button}
          aria-pressed={figure.size === size}
          onMouseDown={keepEditorFocus}
          onClick={() => setFigureAttrs(editor, { size })}
        >
          {SIZE_LABELS[size]}
        </button>
      ))}
      {figure.size !== 'full' &&
        FIGURE_FLOATS.map((float) => (
          <button
            key={float}
            type="button"
            className={styles.button}
            aria-pressed={figure.float === float}
            onMouseDown={keepEditorFocus}
            onClick={() =>
              setFigureAttrs(editor, { float })
            }
          >
            {FLOAT_LABELS[float]}
          </button>
        ))}
      <input
        className={`${styles.input} ${styles.altInput}`}
        type="text"
        aria-label="Alt text"
        placeholder="Alt text"
        value={figure.alt}
        onChange={(event) =>
          setFigureAttrs(editor, {
            alt: event.target.value
          })
        }
      />
      {figure.kind === 'video' && (
        <StartField
          key={`${figure.pos}:${figure.start}`}
          start={figure.start}
          onCommit={(start) =>
            setFigureAttrs(editor, { start })
          }
        />
      )}
      <button
        type="button"
        className={styles.button}
        onMouseDown={keepEditorFocus}
        onClick={() => {
          removeFigure(editor)
          editor.commands.focus()
        }}
      >
        Remove
      </button>
    </fieldset>
  )
}

// Calls onCommit on Enter or blur; text that does not parse is aria-invalid and never committed.
function StartField({
  start,
  onCommit
}: {
  start: number
  onCommit: (start: number) => void
}) {
  const [text, setText] = useState(() =>
    clockFieldText(start)
  )
  const seconds = readClockField(text)
  const commit = () => {
    if (seconds !== undefined && seconds !== start)
      onCommit(seconds)
  }
  return (
    <input
      className={`${styles.input} ${styles.clockInput}`}
      type="text"
      aria-label="Start time"
      title="Start time (m:ss)"
      placeholder="0:00"
      value={text}
      aria-invalid={seconds === undefined || undefined}
      onChange={(event) => setText(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key !== 'Enter') return
        event.preventDefault()
        commit()
      }}
    />
  )
}
