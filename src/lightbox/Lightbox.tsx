'use client'

import {
  type CSSProperties,
  type MouseEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import { FADE_MS } from '@/print/reveal'
import styles from './Lightbox.module.scss'
import type { LightboxItem } from './LightboxProvider'

type Props = {
  items: LightboxItem[]
  start: number
  // Called once the dialog has closed.
  onClose: () => void
}

// Clicks on these never close the viewer.
const CONTENT = 'img, figcaption, button, a'

export function Lightbox({ items, start, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [index] = useState(start)
  const [shown, setShown] = useState(false)
  const [closing, setClosing] = useState(false)

  useLayoutEffect(() => {
    const element = dialog.current
    if (element && !element.open) element.showModal()
    const html = document.documentElement
    const overflow = html.style.overflow
    html.style.overflow = 'hidden'
    return () => {
      html.style.overflow = overflow
    }
  }, [])

  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      setShown(true)
    )
    return () => cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    if (!closing) return
    const timer = setTimeout(
      () => dialog.current?.close(),
      FADE_MS
    )
    return () => clearTimeout(timer)
  }, [closing])

  const close = () => setClosing(true)

  const closeOnBackground = (event: MouseEvent) => {
    if (
      event.target instanceof Element &&
      !event.target.closest(CONTENT)
    )
      close()
  }

  const item = items[index]
  if (!item) return null

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-label="Image viewer"
      data-shown={(shown && !closing) || undefined}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClose={onClose}
      onClick={closeOnBackground}
    >
      <div className={styles.paper} aria-hidden="true" />
      <Slide item={item} />
      <button
        type="button"
        className={styles.close}
        aria-label="Close"
        autoFocus
        onClick={close}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        >
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </dialog>
  )
}

function Slide({ item }: { item: LightboxItem }) {
  const { src, alt, width, height, caption } = item
  const ratio =
    width && height
      ? ({ '--ratio': width / height } as CSSProperties)
      : undefined
  return (
    <figure className={styles.slide}>
      <div className={styles.area}>
        {/* biome-ignore lint/performance/noImgElement: the post's own src at its measured size */}
        <img
          className={styles.image}
          src={src}
          alt={alt}
          width={width}
          height={height}
          decoding="async"
          style={ratio}
        />
      </div>
      {caption && (
        <figcaption className={styles.caption}>
          {caption}
        </figcaption>
      )}
    </figure>
  )
}
