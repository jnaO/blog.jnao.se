'use client'

import {
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import { seekVideo } from '@/posts/videoPlayback'
import { FADE_MS } from '@/print/reveal'
import { dialogClick } from './dialogClick'
import {
  closesOnFullscreenChange,
  enterViewerFullscreen,
  type FullscreenHolder,
  type ViewerFullscreen
} from './fullscreen'
import { Glyph } from './Glyph'
import { step } from './gallery'
import {
  backgroundOpacity,
  dragOffset,
  slideTransform,
  trackTransform
} from './gesture'
import { keyStep } from './keys'
import styles from './Lightbox.module.scss'
import type { LightboxItem } from './LightboxProvider'
import { type Drag, useSwipe } from './useSwipe'

type Props = {
  items: LightboxItem[]
  start: number
  // Called once the dialog has closed; returnFocus is false after a
  // link inside it was followed.
  onClose: (returnFocus: boolean) => void
  // Plays the start item, a video, inside the opening click.
  play?: boolean
}

export function Lightbox({
  items,
  start,
  onClose,
  play = false
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef(true)
  const unlockScroll = useRef(() => undefined as void)
  const fullscreen = useRef<ViewerFullscreen>(undefined)
  // Set once the viewer starts leaving fullscreen itself.
  const leaving = useRef(false)
  // The holder at the last fullscreenchange, or at mount.
  const holder = useRef<FullscreenHolder>('none')
  const [index, setIndex] = useState(start)
  const [shown, setShown] = useState(false)
  const [closing, setClosing] = useState(false)
  const [captionsHidden, setCaptionsHidden] =
    useState(false)
  // -1 up, 1 down, 0 none: where a vertical swipe carries the image.
  const [dismissal, setDismissal] = useState(0)
  const hasPrev = index > 0
  const hasNext = index < items.length - 1

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once, at mount
  useLayoutEffect(() => {
    const element = dialog.current
    if (element && !element.open) {
      element.showModal()
      closeButton.current?.focus()
      holder.current = holderOf(
        document.fullscreenElement,
        element
      )
      const item = items[start]
      const video = element.querySelector<HTMLVideoElement>(
        '[data-current] video'
      )
      if (play && item?.kind === 'video' && video) {
        seekVideo(video, item.startAt())
        video.play().catch(() => undefined)
      }
      // After play(): requestFullscreen consumes the user activation.
      fullscreen.current = enterViewerFullscreen(
        document,
        document.documentElement
      )
    }
    const html = document.documentElement
    const overflow = html.style.overflow
    html.style.overflow = 'hidden'
    unlockScroll.current = () => {
      html.style.overflow = overflow
    }
    return () => unlockScroll.current()
  }, [])

  // Neighbours are decoded before a step reaches them.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs after each index change
  useEffect(() => {
    for (const image of dialog.current?.querySelectorAll(
      'figure:not([data-current]) img'
    ) ?? [])
      (image as HTMLImageElement)
        .decode()
        .catch(() => undefined)
  }, [index])

  // Leaving a slide pauses its video.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs after each index change
  useEffect(() => {
    for (const video of dialog.current?.querySelectorAll(
      'figure:not([data-current]) video'
    ) ?? [])
      (video as HTMLVideoElement).pause()
  }, [index])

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

  const leaveFullscreen = () => {
    leaving.current = true
    fullscreen.current?.leave()
  }
  const close = () => {
    leaveFullscreen()
    setClosing(true)
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: close only sets state and refs
  useEffect(() => {
    const onChange = () => {
      const was = holder.current
      const now = holderOf(
        document.fullscreenElement,
        dialog.current
      )
      holder.current = now
      if (
        closesOnFullscreenChange({
          was,
          now,
          leaving: leaving.current
        })
      )
        close()
    }
    document.addEventListener('fullscreenchange', onChange)
    return () =>
      document.removeEventListener(
        'fullscreenchange',
        onChange
      )
  }, [])
  const go = (delta: number) =>
    setIndex((current) =>
      step(current, delta, items.length)
    )
  // A step from a button or an arrow key; data-swiped is set by a drag.
  const press = (delta: number) => {
    dialog.current?.removeAttribute('data-swiped')
    go(delta)
  }

  // Writes a drag straight to the elements; undefined puts back what
  // React rendered for the current index.
  const showDrag = (drag: Drag | undefined) => {
    const element = dialog.current
    const slide = track.current?.querySelector<HTMLElement>(
      '[data-current]'
    )
    if (
      !element ||
      !track.current ||
      !paper.current ||
      !slide
    )
      return
    if (drag) {
      element.setAttribute('data-dragging', '')
      element.setAttribute('data-swiped', '')
    } else element.removeAttribute('data-dragging')
    track.current.style.transform = trackTransform(
      index,
      drag?.axis === 'x'
        ? dragOffset(drag.dx, hasPrev, hasNext)
        : 0
    )
    slide.style.transform = slideTransform(
      drag?.axis === 'y' ? `${drag.dy}px` : undefined
    )
    paper.current.style.opacity =
      drag?.axis === 'y'
        ? String(backgroundOpacity(drag.dy, drag.height))
        : ''
  }

  const swipe = useSwipe({
    hasPrev,
    hasNext,
    onDrag: showDrag,
    onRelease: (outcome, { dy }) => {
      if (outcome === 'prev') go(-1)
      else if (outcome === 'next') go(1)
      else if (outcome === 'dismiss') {
        setDismissal(dy < 0 ? -1 : 1)
        close()
      }
    }
  })

  const onClick = (event: MouseEvent) => {
    if (swipe.consumeClick()) {
      event.preventDefault()
      return
    }
    const clicked = dialogClick(
      event.target instanceof Element ? event.target : null
    )
    if (clicked === 'background') close()
    if (clicked === 'image')
      setCaptionsHidden((hidden) => !hidden)
    // The link's navigation runs after this handler, on the page.
    if (clicked === 'link') {
      returnFocus.current = false
      leaveFullscreen()
      unlockScroll.current()
      dialog.current?.close()
    }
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
      data-captions-hidden={captionsHidden || undefined}
      onCancel={(event) => {
        event.preventDefault()
        // Esc while a viewer video is fullscreen ends only that.
        if (holder.current === 'video')
          document.exitFullscreen().catch(() => undefined)
        else close()
      }}
      onClose={() => onClose(returnFocus.current)}
      onClick={onClick}
      onKeyDown={(event) => {
        const delta = keyStep({
          key: event.key,
          altKey: event.altKey,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          shiftKey: event.shiftKey,
          target:
            event.target instanceof Element
              ? event.target
              : null
        })
        if (!delta) return
        event.preventDefault()
        press(delta)
      }}
    >
      <div
        ref={paper}
        className={styles.paper}
        aria-hidden="true"
        style={{ opacity: dismissal ? 0 : undefined }}
      />
      <div
        ref={track}
        className={styles.track}
        style={{ transform: trackTransform(index) }}
        {...swipe.handlers}
      >
        {shownSlides.map((each) => (
          <Slide
            key={each}
            item={items[each] as LightboxItem}
            position={each}
            current={each === index}
            offsetY={
              each === index && dismissal
                ? `${dismissal * 100}%`
                : undefined
            }
          />
        ))}
      </div>
      <button
        ref={closeButton}
        type="button"
        className={`${styles.button} ${styles.close}`}
        aria-label="Close image viewer"
        onClick={close}
      >
        <Glyph name="collapse" />
      </button>
      {index > 0 && (
        <button
          type="button"
          className={`${styles.button} ${styles.previous}`}
          aria-label="Previous image"
          data-step
          onClick={() => press(-1)}
        >
          <Glyph name="previous" />
        </button>
      )}
      {index < items.length - 1 && (
        <button
          type="button"
          className={`${styles.button} ${styles.next}`}
          aria-label="Next image"
          data-step
          onClick={() => press(1)}
        >
          <Glyph name="next" />
        </button>
      )}
    </dialog>
  )
}

const holderOf = (
  element: Element | null,
  dialog: Element | null
): FullscreenHolder => {
  if (!element) return 'none'
  return element instanceof HTMLVideoElement &&
    dialog?.contains(element)
    ? 'video'
    : 'viewer'
}

// One image and its caption, placed at position × 100% along the
// track and moved down by offsetY. Slides other than the current one
// are inert.
function Slide({
  item,
  position,
  current,
  offsetY
}: {
  item: LightboxItem
  position: number
  current: boolean
  offsetY?: string
}) {
  const { width, height, caption } = item
  const sized = width && height ? true : undefined
  const style = {
    left: `${position * 100}%`,
    transform: slideTransform(offsetY) || undefined,
    ...(width && height
      ? { '--ratio': width / height }
      : {})
  } as CSSProperties
  return (
    <figure
      className={styles.slide}
      style={style}
      inert={!current}
      data-current={current || undefined}
    >
      <div className={styles.area}>
        {item.kind === 'video' ? (
          // biome-ignore lint/a11y/useMediaCaption: a post video has no caption track
          <video
            className={styles.image}
            src={item.src}
            poster={item.poster}
            width={width}
            height={height}
            controls
            playsInline
            preload="metadata"
            aria-label={item.alt || undefined}
            data-sized={sized}
          />
        ) : (
          // biome-ignore lint/performance/noImgElement: the post's own src at its measured size
          <img
            className={styles.image}
            src={item.src}
            alt={item.alt}
            width={width}
            height={height}
            decoding="async"
            data-sized={sized}
          />
        )}
        {caption && <Caption>{caption}</Caption>}
      </div>
    </figure>
  )
}

// data-scrolls is set while the text is taller than the caption's
// max-height.
function Caption({ children }: { children: ReactNode }) {
  const caption = useRef<HTMLElement>(null)
  const [scrolls, setScrolls] = useState(false)

  useLayoutEffect(() => {
    const element = caption.current
    if (!element) return
    const measure = () =>
      setScrolls(
        element.scrollHeight > element.clientHeight
      )
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const sizes = new ResizeObserver(measure)
    sizes.observe(element)
    return () => sizes.disconnect()
  }, [])

  return (
    <figcaption
      ref={caption}
      className={styles.caption}
      data-scrolls={scrolls || undefined}
    >
      {children}
    </figcaption>
  )
}
