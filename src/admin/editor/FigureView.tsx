'use client'

import {
  NodeViewContent,
  NodeViewWrapper,
  type ReactNodeViewProps
} from '@tiptap/react'
import { memo } from 'react'
import { PrintedImage } from '@/print/PrintedImage'
import styles from './Editor.module.scss'

export const CAPTION_PLACEHOLDER = 'Add a caption'

// Marks the element around the print; stopPrintEvents (editorExtensions.ts) keys on it.
export const PRINT_ATTRIBUTE = 'data-figure-print'

const Print = memo(PrintedImage)

// A body figure in the editor: the published print (src/posts/render.ts passes the same props) above the editable caption. ReactNodeViewRenderer renders the figure.figure element around it.
export function FigureView({
  node,
  selected,
  selectionInside
}: ReactNodeViewProps) {
  const { src, alt, width, height } = node.attrs
  const empty = node.childCount === 0
  return (
    <NodeViewWrapper>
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
      </div>
      <NodeViewContent<'figcaption'>
        as="figcaption"
        data-placeholder={CAPTION_PLACEHOLDER}
        data-caption-empty={empty || undefined}
        data-caption-active={
          selected || selectionInside || undefined
        }
      />
    </NodeViewWrapper>
  )
}
