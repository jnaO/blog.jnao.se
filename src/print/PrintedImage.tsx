'use client'

import { NewspaperImage } from 'newspaper-image'
import {
  type PointerEvent,
  type ReactNode,
  useEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore
} from 'react'
import styles from './PrintedImage.module.scss'
import {
  getPrintServerSnapshot,
  printStore
} from './printStore'
import {
  easeInOut,
  initialReveal,
  nextReveal,
  revealTarget,
  stepFade
} from './reveal'
import settings from './settings.json'

export type PrintedImageProps = {
  src: string
  alt: string
  width?: number
  height?: number
  loading?: 'lazy' | 'eager'
  fetchPriority?: 'high' | 'low' | 'auto'
  printIn?: boolean
}

type PrintedImageOwnProps = PrintedImageProps & {
  // Drawn over the print, before the button in the tab order.
  children?: ReactNode
  // Forces the clean photo.
  clean?: boolean
  // Called once clean is set and the fade is at clean, or print is off.
  onSettled?: () => void
}

const BLOCK = { display: 'block' } as const

const isMouse = (event: PointerEvent) =>
  event.pointerType === 'mouse'

// A print that shows its clean photo while a mouse is over it, and
// keeps it clean while pressed (see reveal.ts). Disabled while print
// is off (printStore.ts).
export function PrintedImage({
  children,
  clean,
  onSettled,
  ...props
}: PrintedImageOwnProps) {
  const [state, dispatch] = useReducer(
    nextReveal,
    initialReveal
  )
  const target = revealTarget(state, clean)
  const print = useSyncExternalStore(
    printStore.subscribe,
    printStore.getSnapshot,
    getPrintServerSnapshot
  )
  const [progress, setProgress] = useState(0)
  const current = useRef(0)
  const settled = useRef(onSettled)
  settled.current = onSettled

  useEffect(() => {
    if (print === 'off' || current.current === target) {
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
  }, [target, clean, print])

  return (
    <span
      className={styles.root}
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
        disabled={print === 'off'}
        aria-pressed={state.kept}
        aria-label={
          props.alt
            ? `Show without print: ${props.alt}`
            : 'Show without print'
        }
        onClick={() => dispatch('toggle')}
      >
        <NewspaperImage
          {...props}
          settings={settings}
          style={BLOCK}
          fade={easeInOut(progress)}
        />
      </button>
    </span>
  )
}
