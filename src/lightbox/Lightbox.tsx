'use client'

import {
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import { FADE_MS } from '@/print/reveal'
import { dialogClick } from './dialogClick'
import {
  type EscapeEvent,
  escapeStep,
  initialEscape
} from './escapePress'
import {
  enterViewerFullscreen,
  type KeyboardLock,
  lockEscape,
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
import {
  type VideoHandle,
  ViewerVideo
} from './ViewerVideo'

type Props = {
  items: LightboxItem[]
  start: number
  // Called once the dialog has closed; returnFocus is false after a
  // link inside it was followed.
  onClose: (returnFocus: boolean) => void
}

export function Lightbox({ items, start, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef(true)
  const unlockScroll = useRef(() => undefined as void)
  const fullscreen = useRef<ViewerFullscreen>(undefined)
  // Set once the viewer starts leaving fullscreen itself.
  const leaving = useRef(false)
  const [index, setIndex] = useState(start)
  const [shown, setShown] = useState(false)
  const [closing, setClosing] = useState(false)
  const [captionsHidden, setCaptionsHidden] =
    useState(false)
  const [videoPlaying, setVideoPlaying] = useState(false)
  // The current video has been played and shows its controls.
  const [videoActive, setVideoActive] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const escapeState = useRef(initialEscape)
  // The current slide's video, when it is one.
  const currentVideo = useRef<VideoHandle>(null)
  // -1 up, 1 down, 0 none: where a vertical swipe carries the image.
  const [dismissal, setDismissal] = useState(0)
  const hasPrev = index > 0
  const hasNext = index < items.length - 1

  useLayoutEffect(() => {
    const element = dialog.current
    if (element && !element.open) {
      element.showModal()
      closeButton.current?.focus()
      fullscreen.current = enterViewerFullscreen(
        document,
        document.documentElement
      )
      setIsFullscreen(document.fullscreenElement !== null)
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

  // A Previous or Next button removed at an end takes focus with it,
  // and a slide that stops being current is inert.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs after each index change
  useLayoutEffect(() => {
    const element = dialog.current
    const active = document.activeElement
    if (
      !element ||
      (active &&
        element.contains(active) &&
        !active.closest('figure:not([data-current])'))
    )
      return
    // The step buttons are display: none on touch screens, where
    // focus() on them does nothing.
    element
      .querySelector<HTMLElement>('[data-step]')
      ?.focus()
    if (document.activeElement !== active) return
    closeButton.current?.focus()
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

  const onEscape = useEffectEvent((event: EscapeEvent) => {
    const step = escapeStep(
      escapeState.current,
      event,
      videoActive
    )
    escapeState.current = step.state
    if (step.action === 'stop') currentVideo.current?.stop()
    if (step.action === 'close') close()
  })

  // Capture phase on window: Escape is the viewer's before the focused
  // <video> or the dialog's close request sees it.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (event.type === 'keyup')
        return onEscape({
          type: 'keyup',
          at: event.timeStamp
        })
      event.preventDefault()
      event.stopImmediatePropagation()
      onEscape({
        type: 'keydown',
        repeat: event.repeat,
        at: event.timeStamp
      })
    }
    const onChange = (event: Event) => {
      const on = document.fullscreenElement !== null
      setIsFullscreen(on)
      if (!on && !leaving.current)
        onEscape({
          type: 'fullscreenExit',
          at: event.timeStamp
        })
    }
    const onRelease = (event: Event) => {
      if (event.type === 'blur' || document.hidden)
        onEscape({ type: 'release', at: event.timeStamp })
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('keyup', onKey, true)
    window.addEventListener('blur', onRelease)
    document.addEventListener('visibilitychange', onRelease)
    document.addEventListener('fullscreenchange', onChange)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('keyup', onKey, true)
      window.removeEventListener('blur', onRelease)
      document.removeEventListener(
        'visibilitychange',
        onRelease
      )
      document.removeEventListener(
        'fullscreenchange',
        onChange
      )
    }
  }, [])

  // While the viewer is fullscreen, Escape reaches the page.
  useEffect(() => {
    if (!isFullscreen || closing) return
    return lockEscape(
      (navigator as { keyboard?: KeyboardLock }).keyboard
    )
  }, [isFullscreen, closing])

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
      data-video-playing={videoPlaying || undefined}
      onCancel={(event) => {
        event.preventDefault()
        onEscape({
          type: 'cancel',
          at: event.timeStamp,
          cancelable: event.cancelable
        })
      }}
      onClose={() => {
        leaveFullscreen()
        onClose(returnFocus.current)
      }}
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
            onPlaying={setVideoPlaying}
            onActive={setVideoActive}
            video={
              each === index ? currentVideo : undefined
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

// One image and its caption, placed at position × 100% along the
// track and moved down by offsetY. Slides other than the current one
// are inert.
function Slide({
  item,
  position,
  current,
  offsetY,
  onPlaying,
  onActive,
  video
}: {
  item: LightboxItem
  position: number
  current: boolean
  offsetY?: string
  onPlaying: (playing: boolean) => void
  onActive: (active: boolean) => void
  video?: RefObject<VideoHandle | null>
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
          <ViewerVideo
            item={item}
            current={current}
            onPlaying={onPlaying}
            onActive={onActive}
            ref={video}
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
