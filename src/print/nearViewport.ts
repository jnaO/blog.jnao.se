'use client'

import {
  type RefObject,
  useEffect,
  useLayoutEffect,
  useState
} from 'react'

// Viewport heights above and below the viewport.
export const PRINT_BAND = 1
export const FREE_BAND = 2

export const PRINT_MARGIN = `${PRINT_BAND * 100}% 0px`
export const FREE_MARGIN = `${FREE_BAND * 100}% 0px`

export type Band = 'print' | 'free'

// The print band sets near when it intersects; the free band clears it
// when it does not; anything else keeps near.
export function nextNear(
  near: boolean,
  band: Band,
  intersecting: boolean
): boolean {
  if (band === 'print' && intersecting) return true
  if (band === 'free' && !intersecting) return false
  return near
}

// Whether a rect lies wholly beyond `band` viewport heights above or
// below the viewport.
export function outsideBand(
  rect: { top: number; bottom: number },
  viewportHeight: number,
  band: number
): boolean {
  return (
    rect.bottom < -band * viewportHeight ||
    rect.top > (1 + band) * viewportHeight
  )
}

const BANDS: [Band, string][] = [
  ['print', PRINT_MARGIN],
  ['free', FREE_MARGIN]
]

// True on the server and the first render. A layout effect then
// clears it when the element lies outside the free band, before any
// observer reports. Always true without IntersectionObserver.
export function useNearViewport(
  ref: RefObject<Element | null>
): boolean {
  const [near, setNear] = useState(true)

  useLayoutEffect(() => {
    const element = ref.current
    if (
      element &&
      typeof IntersectionObserver !== 'undefined' &&
      outsideBand(
        element.getBoundingClientRect(),
        window.innerHeight,
        FREE_BAND
      )
    )
      setNear(false)
  }, [ref])

  useEffect(() => {
    const element = ref.current
    if (
      !element ||
      typeof IntersectionObserver === 'undefined'
    )
      return
    const observers = BANDS.map(([band, rootMargin]) => {
      const observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[entries.length - 1]
          if (entry)
            setNear((current) =>
              nextNear(current, band, entry.isIntersecting)
            )
        },
        { rootMargin }
      )
      observer.observe(element)
      return observer
    })
    return () => {
      for (const observer of observers)
        observer.disconnect()
    }
  }, [ref])

  return near
}
