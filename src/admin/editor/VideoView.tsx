'use client'

import {
  NodeViewContent,
  NodeViewWrapper,
  type ReactNodeViewProps
} from '@tiptap/react'
import {
  memo,
  useCallback,
  useSyncExternalStore
} from 'react'
import { PrintedImage } from '@/print/PrintedImage'
import styles from './Editor.module.scss'
import {
  CAPTION_PLACEHOLDER,
  PRINT_ATTRIBUTE
} from './FigureView'
import { PosterFramePreview } from './PosterFramePreview'
import { posterPreview } from './posterPreview'
import { posterSrc, posterVersions } from './posterVersions'

const Print = memo(PrintedImage)

export const NO_POSTER =
  'This video has no poster. Type a poster time in the bar, then choose Set poster.'

// A video in the editor: the printed poster, as on a figure, above an always-present editable caption. The MP4 loads only for a poster frame preview (PosterFramePreview). ReactNodeViewRenderer renders the figure.figure element around it.
export function VideoView({
  node,
  selected,
  selectionInside
}: ReactNodeViewProps) {
  const { src, poster, alt, width, height } = node.attrs
  const empty = node.childCount === 0
  const getVersion = useCallback(
    () => posterVersions.get(poster),
    [poster]
  )
  const version = useSyncExternalStore(
    posterVersions.subscribe,
    getVersion,
    getVersion
  )
  const getPreview = useCallback(
    () => posterPreview.get(src),
    [src]
  )
  const preview = useSyncExternalStore(
    posterPreview.subscribe,
    getPreview,
    getPreview
  )
  return (
    <NodeViewWrapper>
      <div
        contentEditable={false}
        className={styles.videoPrint}
        {...(poster ? { [PRINT_ATTRIBUTE]: '' } : {})}
      >
        {poster ? (
          <Print
            src={posterSrc(poster, version)}
            alt={alt}
            width={width ?? undefined}
            height={height ?? undefined}
            loading="lazy"
          />
        ) : (
          <p className={styles.noPoster}>{NO_POSTER}</p>
        )}
        {src && preview !== undefined && (
          <PosterFramePreview
            key={src}
            src={src}
            seconds={preview}
          />
        )}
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
