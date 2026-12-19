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
import { step } from './gallery'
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
  const closeButton = useRef<HTMLButtonElement>(null)
  const [index, setIndex] = useState(start)
  const [shown, setShown] = useState(false)
  const [closing, setClosing] = useState(false)

  useLayoutEffect(() => {
    const element = dialog.current
    if (element && !element.open) {
      element.showModal()
      closeButton.current?.focus()
    }
    const html = document.documentElement
    const overflow = html.style.overflow
    html.style.overflow = 'hidden'
    return () => {
      html.style.overflow = overflow
    }
  }, [])

  // A Previous or Next button removed at an end takes focus with it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs after each index change
  useLayoutEffect(() => {
    const element = dialog.current
    if (
      !element ||
      element.contains(document.activeElement)
    )
      return
    const fallback =
      element.querySelector<HTMLElement>('[data-step]') ??
      closeButton.current
    fallback?.focus()
  }, [index])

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
  const go = (delta: number) =>
    setIndex((current) =>
      step(current, delta, items.length)
    )

  const closeOnBackground = (event: MouseEvent) => {
    if (
      event.target instanceof Element &&
      !event.target.closest(CONTENT)
    )
      close()
  }

  const shownSlides = [index - 1, index, index + 1].filter(
    (each) => each >= 0 && each < items.length
  )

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
      onKeyDown={(event) => {
        const delta = KEY_STEPS[event.key]
        if (!delta) return
        event.preventDefault()
        go(delta)
      }}
    >
      <div className={styles.paper} aria-hidden="true" />
      <div
        className={styles.track}
        style={{
          transform: `translateX(${-index * 100}%)`
        }}
      >
        {shownSlides.map((each) => (
          <Slide
            key={each}
            item={items[each] as LightboxItem}
            position={each}
            current={each === index}
          />
        ))}
      </div>
      <button
        ref={closeButton}
        type="button"
        className={`${styles.circle} ${styles.close}`}
        aria-label="Close"
        onClick={close}
      >
        <Glyph d="M6 6l12 12M18 6L6 18" />
      </button>
      {index > 0 && (
        <button
          type="button"
          className={`${styles.circle} ${styles.previous}`}
          aria-label="Previous image"
          data-step
          onClick={() => go(-1)}
        >
          <Glyph d="M15 5l-7 7 7 7" />
        </button>
      )}
      {index < items.length - 1 && (
        <button
          type="button"
          className={`${styles.circle} ${styles.next}`}
          aria-label="Next image"
          data-step
          onClick={() => go(1)}
        >
          <Glyph d="M9 5l7 7-7 7" />
        </button>
      )}
    </dialog>
  )
}

const KEY_STEPS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1
}

function Glyph({ d }: { d: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  )
}

// One image and its caption, placed at position × 100% along the
// track. Slides other than the current one are inert.
function Slide({
  item,
  position,
  current
}: {
  item: LightboxItem
  position: number
  current: boolean
}) {
  const { src, alt, width, height, caption } = item
  const style = {
    left: `${position * 100}%`,
    ...(width && height
      ? { '--ratio': width / height }
      : {})
  } as CSSProperties
  return (
    <figure
      className={styles.slide}
      style={style}
      inert={!current}
    >
      <div className={styles.area}>
        {/* biome-ignore lint/performance/noImgElement: the post's own src at its measured size */}
        <img
          className={styles.image}
          src={src}
          alt={alt}
          width={width}
          height={height}
          decoding="async"
          data-sized={(width && height) || undefined}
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
