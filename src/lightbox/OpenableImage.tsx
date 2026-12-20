'use client'

import {
  type ReactNode,
  use,
  useLayoutEffect,
  useRef
} from 'react'
import {
  PrintedImage,
  type PrintedImageProps
} from '@/print/PrintedImage'
import { ExpandButton, expandLabel } from './ExpandButton'
import { LightboxContext } from './LightboxProvider'
import styles from './OpenableImage.module.scss'

type Props = PrintedImageProps & {
  // Shown under the image in the viewer; not rendered here.
  caption?: ReactNode
}

// Under a LightboxProvider, a print with a corner button that opens
// the viewer. Without one, a plain PrintedImage.
export function OpenableImage({
  caption,
  ...image
}: Props) {
  const lightbox = use(LightboxContext)
  const slot = useRef<HTMLSpanElement>(null)
  const { src, alt, width, height } = image

  useLayoutEffect(() => {
    const element = slot.current
    if (!lightbox || !element) return
    return lightbox.register(element, {
      kind: 'image',
      src,
      alt,
      width,
      height,
      caption
    })
  }, [lightbox, src, alt, width, height, caption])

  if (!lightbox) return <PrintedImage {...image} />
  return (
    <span ref={slot} className={styles.slot}>
      <PrintedImage {...image}>
        <ExpandButton
          label={expandLabel('image', alt)}
          onClick={() => {
            if (slot.current) lightbox.open(slot.current)
          }}
        />
      </PrintedImage>
    </span>
  )
}
