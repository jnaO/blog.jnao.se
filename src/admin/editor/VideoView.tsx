'use client'

import {
  NodeViewContent,
  NodeViewWrapper,
  type ReactNodeViewProps
} from '@tiptap/react'
import { CAPTION_PLACEHOLDER } from './FigureView'

// A video in the editor: the poster-sized <video> without controls above an always-present editable caption. ReactNodeViewRenderer renders the figure.figure element around it.
export function VideoView({
  node,
  selected,
  selectionInside
}: ReactNodeViewProps) {
  const { src, poster, alt, width, height } = node.attrs
  const empty = node.childCount === 0
  return (
    <NodeViewWrapper>
      <div contentEditable={false}>
        {/* biome-ignore lint/a11y/useMediaCaption: a post video has no caption track */}
        <video
          src={src}
          poster={poster}
          width={width ?? undefined}
          height={height ?? undefined}
          preload="none"
          aria-label={alt || undefined}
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
