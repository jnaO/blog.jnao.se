import type { ReactNode } from 'react'
import { OpenableImage } from '@/lightbox/OpenableImage'
import type { PrintedImageProps } from '@/print/PrintedImage'
import type {
  FigureFloat,
  FigureSize
} from './nodes/figure'

type Props = PrintedImageProps & {
  // The post's lead image: figure.figure.lead, wide, never floated.
  lead?: boolean
  size?: FigureSize
  float?: FigureFloat
  caption?: ReactNode
}

// A post figure as published; it opens the viewer under a
// LightboxProvider. The Figure node's renderHTML (nodes/figure.ts)
// writes the same figure attributes around a plain <img>.
export function PostFigure({
  lead = false,
  size = 'column',
  float = 'none',
  caption,
  ...image
}: Props) {
  return (
    <figure
      className={lead ? 'figure lead' : 'figure'}
      data-size={lead ? 'wide' : size}
      data-float={lead ? undefined : float}
    >
      <OpenableImage {...image} caption={caption} />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  )
}
