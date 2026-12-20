import type { ReactNode } from 'react'
import type {
  FigureFloat,
  FigureSize
} from './nodes/figure'
import { videoId } from './nodes/video'
import { PlayableVideo } from './PlayableVideo'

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
// <video> without controls; PlayableVideo renders the video.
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
  const id = videoId(src)
  return (
    <figure
      className="figure"
      id={id}
      data-size={size}
      data-float={float}
      data-start={start > 0 ? start : undefined}
    >
      <PlayableVideo
        id={id}
        src={start > 0 ? `${src}#t=${start}` : src}
        poster={poster}
        alt={alt}
        width={width}
        height={height}
        start={start}
        caption={caption}
      />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  )
}
