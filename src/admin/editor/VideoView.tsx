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
import { posterSrc, posterVersions } from './posterVersions'

const Print = memo(PrintedImage)

export const NO_POSTER =
  'This video has no poster. Type a poster time in the bar, then choose Set poster.'

// A video in the editor: the printed poster, as on a figure, above an always-present editable caption. The editor never loads the MP4. ReactNodeViewRenderer renders the figure.figure element around it.
export function VideoView({
  node,
  selected,
  selectionInside
}: ReactNodeViewProps) {
  const { poster, alt, width, height } = node.attrs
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
  return (
    <NodeViewWrapper>
      {poster ? (
        <div
          contentEditable={false}
          className={styles.print}
          {...{ [PRINT_ATTRIBUTE]: '' }}
        >
          <Print
            src={posterSrc(poster, version)}
            alt={alt}
            width={width ?? undefined}
            height={height ?? undefined}
            loading="lazy"
          />
        </div>
      ) : (
        <p
          contentEditable={false}
          className={styles.noPoster}
        >
          {NO_POSTER}
        </p>
      )}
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
