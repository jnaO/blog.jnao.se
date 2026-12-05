'use client'

import {
  FIGURE_FLOATS,
  FIGURE_SIZES,
  type FigureFloat,
  type FigureSize
} from '@/posts/nodes/figure'
import styles from './Editor.module.scss'
import { keepEditorFocus } from './FormatTools'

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

type Props = {
  size: FigureSize
  float: FigureFloat
  alt: string
  onChange: (attrs: {
    size?: FigureSize
    float?: FigureFloat
    alt?: string
  }) => void
  onRemove: () => void
}

// A body figure's toolbar, over the top of its print (FigureView). Floats are offered for column and wide figures only (ARCHITECTURE.md, Post page).
export function FigureTools({
  size,
  float,
  alt,
  onChange,
  onRemove
}: Props) {
  return (
    <div
      role="toolbar"
      aria-label="Figure"
      className={styles.figureTools}
    >
      {FIGURE_SIZES.map((value) => (
        <button
          key={value}
          type="button"
          className={styles.button}
          aria-pressed={size === value}
          onMouseDown={keepEditorFocus}
          onClick={() => onChange({ size: value })}
        >
          {SIZE_LABELS[value]}
        </button>
      ))}
      {size !== 'full' &&
        FIGURE_FLOATS.map((value) => (
          <button
            key={value}
            type="button"
            className={styles.button}
            aria-pressed={float === value}
            onMouseDown={keepEditorFocus}
            onClick={() => onChange({ float: value })}
          >
            {FLOAT_LABELS[value]}
          </button>
        ))}
      <input
        className={`${styles.input} ${styles.altInput}`}
        type="text"
        aria-label="Alt text"
        placeholder="Alt text"
        value={alt}
        onChange={(event) =>
          onChange({ alt: event.target.value })
        }
      />
      <button
        type="button"
        className={styles.button}
        onMouseDown={keepEditorFocus}
        onClick={onRemove}
      >
        Remove
      </button>
    </div>
  )
}
