'use client'

import {
  type RefObject,
  useEffect,
  useLayoutEffect,
  useState
} from 'react'

// The band's half-height either side of the viewport centre, in
// viewport heights.
export const CENTRE_BAND = 0.2

const EDGE = `-${Math.round((0.5 - CENTRE_BAND) * 100)}%`
export const CENTRE_MARGIN = `${EDGE} 0px ${EDGE} 0px`

// Whether the rect's vertical midpoint lies within the viewport centre
// ± CENTRE_BAND viewport heights, edges included.
export function inCentreBand(
  rect: { top: number; bottom: number },
  viewportHeight: number
): boolean {
  const middle = (rect.top + rect.bottom) / 2
  return (
    middle >= (0.5 - CENTRE_BAND) * viewportHeight &&
    middle <= (0.5 + CENTRE_BAND) * viewportHeight
  )
}

// Whether the element, a sentinel at its owner's vertical centre, is
// inside the centre band. False on the server and the first render; a
// layout effect checks it before any observer reports. Always false
// without IntersectionObserver.
export function useCentreBand(
  ref: RefObject<Element | null>
): boolean {
  const [centred, setCentred] = useState(false)

  useLayoutEffect(() => {
    const element = ref.current
    if (
      element &&
      typeof IntersectionObserver !== 'undefined' &&
      inCentreBand(
        element.getBoundingClientRect(),
        window.innerHeight
      )
    )
      setCentred(true)
  }, [ref])

  useEffect(() => {
    const element = ref.current
    if (
      !element ||
      typeof IntersectionObserver === 'undefined'
    )
      return
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1]
        if (entry) setCentred(entry.isIntersecting)
      },
      { rootMargin: CENTRE_MARGIN }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])

  return centred
}
