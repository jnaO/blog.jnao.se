'use client'

import {
  NodeViewContent,
  NodeViewWrapper,
  type ReactNodeViewProps
} from '@tiptap/react'
import { memo } from 'react'
import type {
  FigureFloat,
  FigureSize
} from '@/posts/nodes/figure'
import { PrintedImage } from '@/print/PrintedImage'
import styles from './Editor.module.scss'
import { FigureTools } from './FigureTools'
import {
  removeFigure,
  setFigureAttrs
} from './figureCommands'

export const CAPTION_PLACEHOLDER = 'Add a caption'

// Marks the element around the print and FigureTools; stopPrintEvents (editorExtensions.ts) keys on it.
export const PRINT_ATTRIBUTE = 'data-figure-print'

const Print = memo(PrintedImage)

// A body figure in the editor: the published print (src/posts/render.ts passes the same props) with FigureTools over it, above the editable caption. ReactNodeViewRenderer renders the figure.figure element around it.
export function FigureView({
  editor,
  node,
  getPos,
  selected,
  selectionInside
}: ReactNodeViewProps) {
  const { src, alt, width, height, size, float } =
    node.attrs
  const empty = node.childCount === 0
  const active = selected || selectionInside
  const at = (run: (pos: number) => void) => {
    const pos = getPos()
    if (typeof pos === 'number') run(pos)
  }
  return (
    <NodeViewWrapper
      data-figure-active={active || undefined}
    >
      <div
        contentEditable={false}
        className={styles.print}
        {...{ [PRINT_ATTRIBUTE]: '' }}
      >
        <Print
          src={src}
          alt={alt}
          width={width ?? undefined}
          height={height ?? undefined}
          loading="lazy"
        />
        <FigureTools
          size={size as FigureSize}
          float={float as FigureFloat}
          alt={alt}
          onChange={(attrs) =>
            at((pos) => setFigureAttrs(editor, pos, attrs))
          }
          onRemove={() =>
            at((pos) => {
              removeFigure(editor, pos)
              editor.commands.focus()
            })
          }
        />
      </div>
      <NodeViewContent<'figcaption'>
        as="figcaption"
        data-placeholder={CAPTION_PLACEHOLDER}
        data-caption-empty={empty || undefined}
        data-caption-active={active || undefined}
      />
    </NodeViewWrapper>
  )
}
