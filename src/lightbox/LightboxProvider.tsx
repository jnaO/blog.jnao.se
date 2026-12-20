'use client'

import {
  createContext,
  type ReactNode,
  useCallback,
  useMemo,
  useRef,
  useState
} from 'react'
import { flushSync } from 'react-dom'
import { inDocumentOrder } from './gallery'
import { Lightbox } from './Lightbox'

export type LightboxItem =
  | {
      kind: 'image'
      src: string
      alt: string
      width?: number
      height?: number
      caption?: ReactNode
    }
  | {
      kind: 'video'
      src: string
      poster: string
      alt?: string
      width?: number
      height?: number
      caption?: ReactNode
      // Seconds the viewer's copy starts at.
      startAt: () => number
    }

type Registry = {
  // Returns the unregister function.
  register(element: Element, item: LightboxItem): () => void
  // play starts the opened video; called inside the opening click.
  open(element: Element, options?: { play?: boolean }): void
}

export const LightboxContext = createContext<
  Registry | undefined
>(undefined)

type Viewing = {
  items: LightboxItem[]
  start: number
  play: boolean
}

// Holds the post's openable images and renders the viewer while one
// is open. Rendered by src/app/[slug]/page.tsx only.
export function LightboxProvider({
  children
}: {
  children: ReactNode
}) {
  const registry = useRef(new Map<Element, LightboxItem>())
  const [viewing, setViewing] = useState<Viewing>()
  const opener = useRef<Element>(undefined)

  const register = useCallback(
    (element: Element, item: LightboxItem) => {
      registry.current.set(element, item)
      return () => {
        registry.current.delete(element)
      }
    },
    []
  )

  const open = useCallback(
    (element: Element, { play = false } = {}) => {
      const elements = inDocumentOrder([
        ...registry.current.keys()
      ])
      const start = elements.indexOf(element)
      if (start < 0) return
      opener.current = element
      // The dialog mounts, and its layout effects run, inside the click.
      flushSync(() =>
        setViewing({
          items: elements.map(
            (each) =>
              registry.current.get(each) as LightboxItem
          ),
          start,
          play
        })
      )
    },
    []
  )

  // Called after the dialog has closed.
  const close = useCallback((returnFocus: boolean) => {
    setViewing(undefined)
    if (returnFocus)
      opener.current
        ?.querySelector<HTMLElement>('[data-expand]')
        ?.focus({ preventScroll: true })
  }, [])

  const value = useMemo(
    () => ({ register, open }),
    [register, open]
  )

  return (
    <LightboxContext value={value}>
      {children}
      {viewing && (
        <Lightbox
          items={viewing.items}
          start={viewing.start}
          play={viewing.play}
          onClose={close}
        />
      )}
    </LightboxContext>
  )
}
