import type { ReactNode } from 'react'
import type {
  FigureFloat,
  FigureSize
} from './nodes/figure'
import { videoId } from './nodes/video'

type Props = {
  src: string
  poster: string
  alt?: string
  width?: number
  height?: number
  size?: FigureSize
  float?: FigureFloat
  // Seconds into the video; the figure carries it as data-start.
  start?: number
  caption?: ReactNode
}

// A post video as published. The Video node's renderHTML
// (nodes/video.ts) writes the same figure attributes around a
// <video> without controls.
export function PostVideo({
  src,
  poster,
  alt,
  width,
  height,
  size = 'column',
  float = 'none',
  start = 0,
  caption
}: Props) {
  return (
    <figure
      className="figure"
      id={videoId(src)}
      data-size={size}
      data-float={float}
      data-start={start > 0 ? start : undefined}
    >
      {/* biome-ignore lint/a11y/useMediaCaption: a post video has no caption track */}
      <video
        src={start > 0 ? `${src}#t=${start}` : src}
        poster={poster}
        width={width}
        height={height}
        controls
        preload="none"
        playsInline
        aria-label={alt || undefined}
      />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  )
}
