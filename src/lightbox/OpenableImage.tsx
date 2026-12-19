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
import { LightboxContext } from './LightboxProvider'
import styles from './OpenableImage.module.scss'

type Props = PrintedImageProps & {
  // Shown under the image in the viewer; not rendered here.
  caption?: ReactNode
}

export const openLabel = (alt: string) =>
  alt ? `Open image: ${alt}` : 'Open image'

// Under a LightboxProvider, a print that opens the viewer on a click
// and clears in the centre band. Without one, a plain PrintedImage.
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
      <PrintedImage
        {...image}
        scrollReveal
        action={{
          label: openLabel(alt),
          run: () => {
            if (slot.current) lightbox.open(slot.current)
          }
        }}
      />
    </span>
  )
}
