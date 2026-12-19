'use client'

import { NewspaperImage } from 'newspaper-image'
import {
  type PointerEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore
} from 'react'
import { useCentreBand } from './centreBand'
import { keepPrintContextOpen } from './contextKeeper'
import { useNearViewport } from './nearViewport'
import styles from './PrintedImage.module.scss'
import {
  getPrintServerSnapshot,
  printStore
} from './printStore'
import {
  easeInOut,
  initialReveal,
  nextReveal,
  printFading,
  revealTarget,
  stepFade
} from './reveal'
import settings from './settings.json'
import { UnprintedImage } from './UnprintedImage'

export type PrintedImageProps = {
  src: string
  alt: string
  width?: number
  height?: number
  loading?: 'lazy' | 'eager'
  fetchPriority?: 'high' | 'low' | 'auto'
}

type PrintedImageOwnProps = PrintedImageProps & {
  // Drawn over the print, before the button in the tab order.
  children?: ReactNode
  // Forces the clean photo.
  clean?: boolean
  // Called once clean is set and the fade is at clean.
  onSettled?: () => void
  // Clean while the image's vertical centre is in the centre band
  // (centreBand.ts).
  scrollReveal?: boolean
  // A click runs this in place of the print toggle.
  action?: PrintAction
}

export type PrintAction = {
  label: string
  run: () => void
}

// The button's toggle or action attributes.
export function buttonAttributes({
  alt,
  kept,
  printOff,
  action
}: {
  alt: string
  kept: boolean
  printOff: boolean
  action?: PrintAction
}) {
  if (action)
    return {
      disabled: false,
      'aria-pressed': undefined,
      'aria-label': action.label
    }
  return {
    disabled: printOff,
    'aria-pressed': kept,
    'aria-label': alt
      ? `Show without print: ${alt}`
      : 'Show without print'
  }
}

const BLOCK = { display: 'block' } as const

const isMouse = (event: PointerEvent) =>
  event.pointerType === 'mouse'

// A print that shows its clean photo while a mouse is over it, and
// keeps it clean while pressed (see reveal.ts), or runs its action on
// a click. Faded to clean while print is off (printStore.ts), and then
// disabled unless it has an action. The print mounts only near the viewport
// (nearViewport.ts); otherwise UnprintedImage shows paper.
export function PrintedImage({
  children,
  clean,
  onSettled,
  scrollReveal = false,
  action,
  ...props
}: PrintedImageOwnProps) {
  const [state, dispatch] = useReducer(
    nextReveal,
    initialReveal
  )
  const print = useSyncExternalStore(
    printStore.subscribe,
    printStore.getSnapshot,
    getPrintServerSnapshot
  )
  const printOff = print === 'off'
  const root = useRef<HTMLSpanElement>(null)
  const sentinel = useRef<HTMLSpanElement>(null)
  const centred = useCentreBand(sentinel)
  const target = revealTarget(
    state,
    clean,
    printOff,
    scrollReveal && centred
  )
  const near = useNearViewport(root)
  const [printable, setPrintable] = useState(true)
  const [ratio, setRatio] = useState<string>()
  const showPrint = near || !printable
  const showing = useRef(showPrint)
  showing.current = showPrint
  const [progress, setProgress] = useState(0)
  const current = useRef(0)
  const settled = useRef(onSettled)
  settled.current = onSettled

  useEffect(() => {
    if (!keepPrintContextOpen()) setPrintable(false)
  }, [])

  // A print that mounts with print off starts clean; the first render
  // reads the server snapshot ('on').
  useLayoutEffect(() => {
    if (printStore.getSnapshot() === 'off') {
      current.current = 1
      setProgress(1)
    }
  }, [])

  useEffect(() => {
    const element = root.current
    if (!element || !showPrint) return
    const sizes =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(() => {
            const { width, height } =
              element.getBoundingClientRect()
            if (width > 0 && height > 0)
              setRatio(`${width} / ${height}`)
          })
    sizes?.observe(element)
    const canvasGone = new MutationObserver(() => {
      if (
        showing.current &&
        !element.querySelector('canvas')
      )
        setPrintable(false)
    })
    canvasGone.observe(element, {
      childList: true,
      subtree: true
    })
    return () => {
      sizes?.disconnect()
      canvasGone.disconnect()
    }
  }, [showPrint])

  useEffect(() => {
    if (current.current === target || !showPrint) {
      current.current = target
      setProgress(target)
      if (clean) settled.current?.()
      return
    }
    let last = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      current.current = stepFade(
        current.current,
        target,
        now - last
      )
      last = now
      setProgress(current.current)
      if (current.current !== target)
        frame = requestAnimationFrame(step)
      else if (clean) settled.current?.()
    })
    return () => cancelAnimationFrame(frame)
  }, [target, clean, showPrint])

  return (
    <span
      ref={root}
      className={styles.root}
      style={
        showPrint || !ratio
          ? undefined
          : { aspectRatio: ratio }
      }
      onPointerEnter={(event) => {
        if (isMouse(event) && print === 'on')
          dispatch('enter')
      }}
      onPointerLeave={(event) => {
        if (isMouse(event) && print === 'on')
          dispatch('leave')
      }}
    >
      {children}
      <button
        type="button"
        className={styles.button}
        data-print-fading={
          printFading(printOff, progress) || undefined
        }
        {...buttonAttributes({
          alt: props.alt,
          kept: state.kept,
          printOff,
          action
        })}
        onClick={action?.run ?? (() => dispatch('toggle'))}
      >
        {showPrint ? (
          <NewspaperImage
            {...props}
            printIn={target === 0}
            settings={settings}
            style={BLOCK}
            fade={easeInOut(progress)}
          />
        ) : (
          <UnprintedImage
            {...props}
            paper={1 - easeInOut(progress)}
          />
        )}
      </button>
      {scrollReveal && (
        <span
          ref={sentinel}
          aria-hidden="true"
          className={styles.sentinel}
        />
      )}
    </span>
  )
}
