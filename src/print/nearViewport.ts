'use client'

import { type RefObject, useEffect, useState } from 'react'

export const PRINT_MARGIN = '100% 0px'
export const FREE_MARGIN = '200% 0px'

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

const BANDS: [Band, string][] = [
  ['print', PRINT_MARGIN],
  ['free', FREE_MARGIN]
]

// True until the observers report, and always true without
// IntersectionObserver.
export function useNearViewport(
  ref: RefObject<Element | null>
): boolean {
  const [near, setNear] = useState(true)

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
