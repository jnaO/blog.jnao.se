'use client'

import {
  type ReactNode,
  useEffect,
  useRef,
  useState
} from 'react'
import {
  type ChromeEvent,
  IDLE_MS,
  initialChrome,
  nextChrome
} from './visibility'

const CURSOR_QUERY = '(hover: hover) and (pointer: fine)'

// scrollY clamped to [0, max scroll]; iOS reports overscroll
// outside it.
function scrollPosition() {
  const max =
    document.documentElement.scrollHeight -
    window.innerHeight
  return Math.min(
    Math.max(window.scrollY, 0),
    Math.max(max, 0)
  )
}

// The masthead's <header>. data-shown is "true" on the server and
// follows nextChrome after hydration.
export function ChromeBar({
  className,
  children
}: {
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLElement>(null)
  const [shown, setShown] = useState(true)

  useEffect(() => {
    const bar = ref.current
    if (!bar) return
    const media = window.matchMedia(CURSOR_QUERY)
    const mode = () => (media.matches ? 'cursor' : 'touch')
    let state = initialChrome(mode(), scrollPosition())
    const dispatch = (event: ChromeEvent) => {
      state = nextChrome(state, event, bar.offsetHeight)
      setShown(state.shown)
    }

    let frame = 0
    const onScroll = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        dispatch({ type: 'scroll', y: scrollPosition() })
      })
    }

    let idle: ReturnType<typeof setTimeout> | undefined
    const restartIdle = () => {
      clearTimeout(idle)
      idle = setTimeout(
        () => dispatch({ type: 'idle' }),
        IDLE_MS
      )
    }
    let lastX = Number.NaN
    let lastY = Number.NaN
    // A browser may send a pointermove at an unchanged screen
    // position while the page scrolls.
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      if (event.buttons !== 0) return
      if (
        event.screenX === lastX &&
        event.screenY === lastY
      )
        return
      lastX = event.screenX
      lastY = event.screenY
      dispatch({
        type: 'pointer',
        overBar: bar.contains(event.target as Node)
      })
      restartIdle()
    }

    // relatedTarget is null when the pointer leaves the document.
    const onPointerOut = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      if (event.relatedTarget !== null) return
      dispatch({ type: 'leave' })
      restartIdle()
    }

    const onModeChange = () =>
      dispatch({ type: 'mode', mode: mode() })

    window.addEventListener('scroll', onScroll, {
      passive: true
    })
    document.addEventListener(
      'pointermove',
      onPointerMove,
      {
        passive: true
      }
    )
    document.addEventListener('pointerout', onPointerOut)
    media.addEventListener('change', onModeChange)
    return () => {
      document.removeEventListener(
        'pointerout',
        onPointerOut
      )
      window.removeEventListener('scroll', onScroll)
      document.removeEventListener(
        'pointermove',
        onPointerMove
      )
      media.removeEventListener('change', onModeChange)
      cancelAnimationFrame(frame)
      clearTimeout(idle)
    }
  }, [])

  return (
    <header
      ref={ref}
      className={className}
      data-shown={shown}
    >
      {children}
    </header>
  )
}
