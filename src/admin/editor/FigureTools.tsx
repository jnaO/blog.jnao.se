'use client'

import type { Editor } from '@tiptap/core'
import { useEditorState } from '@tiptap/react'
import {
  FIGURE_FLOATS,
  FIGURE_SIZES,
  type FigureFloat,
  type FigureSize
} from '@/posts/nodes/figure'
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

// The bar's figure group, shown while a figure is selected or holds the caret. Floats are offered for column and wide figures only (ARCHITECTURE.md, Post page).
export function FigureTools({
  editor
}: {
  editor: Editor | null
}) {
  const figure = useEditorState({
    editor,
    selector: ({ editor }) => {
      const found = editor && figureAt(editor.state)
      if (!found) return null
      const { size, float, alt } = found.node.attrs
      return {
        size: size as FigureSize,
        float: float as FigureFloat,
        alt: alt as string
      }
    }
  })
  if (!editor || !figure) return null

  return (
    <fieldset
      className={`${styles.group} ${styles.fieldset}`}
    >
      <legend className={styles.visuallyHidden}>
        Figure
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
