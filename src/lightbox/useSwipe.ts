'use client'

import { type PointerEvent, useRef, useState } from 'react'
import {
  type Axis,
  inControlStrip,
  lockAxis,
  type Outcome,
  releaseOutcome,
  type Sample,
  velocity
} from './gesture'

export type Drag = {
  axis: Axis
  dx: number
  dy: number
  width: number
  height: number
}

type Gesture = {
  id: number
  x: number
  y: number
  axis?: Axis
  samples: Sample[]
}

const MAX_SAMPLES = 12
// The native control strip at the bottom of a <video>, in rem.
const CONTROL_STRIP_REM = 3.5

const onControlStrip = (
  event: PointerEvent<HTMLElement>
) => {
  const video =
    event.target instanceof Element
      ? event.target.closest('video')
      : null
  if (!video) return false
  const rem = Number.parseFloat(
    getComputedStyle(document.documentElement).fontSize
  )
  return inControlStrip(
    event.clientY,
    video.getBoundingClientRect(),
    CONTROL_STRIP_REM * rem
  )
}

// Touch and pen drags on one element (gesture.ts). drag is set while a
// drag has locked an axis. A second pointer cancels the drag. A drag
// that locked an axis captures the pointer and swallows the click
// that follows it (consumeClick); a tap that never locked stays a
// click.
export function useSwipe({
  hasPrev,
  hasNext,
  onRelease
}: {
  hasPrev: boolean
  hasNext: boolean
  onRelease: (outcome: Outcome, drag: Drag) => void
}) {
  const gesture = useRef<Gesture>(undefined)
  const swallowClick = useRef(false)
  const [drag, setDrag] = useState<Drag>()

  const cancel = () => {
    gesture.current = undefined
    setDrag(undefined)
  }

  const onPointerDown = (
    event: PointerEvent<HTMLElement>
  ) => {
    if (event.pointerType === 'mouse') return
    if (gesture.current) return cancel()
    if (onControlStrip(event)) return
    swallowClick.current = false
    gesture.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      samples: [
        {
          t: event.timeStamp,
          x: event.clientX,
          y: event.clientY
        }
      ]
    }
  }

  const onPointerMove = (
    event: PointerEvent<HTMLElement>
  ) => {
    const current = gesture.current
    if (current?.id !== event.pointerId) return
    const dx = event.clientX - current.x
    const dy = event.clientY - current.y
    current.samples = [
      ...current.samples.slice(1 - MAX_SAMPLES),
      {
        t: event.timeStamp,
        x: event.clientX,
        y: event.clientY
      }
    ]
    if (!current.axis) {
      current.axis = lockAxis(dx, dy)
      if (!current.axis) return
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    const { width, height } =
      event.currentTarget.getBoundingClientRect()
    setDrag({ axis: current.axis, dx, dy, width, height })
  }

  const onPointerUp = (
    event: PointerEvent<HTMLElement>
  ) => {
    const current = gesture.current
    if (current?.id !== event.pointerId) return
    gesture.current = undefined
    if (!current.axis) return
    swallowClick.current = true
    const { width, height } =
      event.currentTarget.getBoundingClientRect()
    const released: Drag = {
      axis: current.axis,
      dx: event.clientX - current.x,
      dy: event.clientY - current.y,
      width,
      height
    }
    setDrag(undefined)
    onRelease(
      releaseOutcome({
        ...released,
        ...velocity(current.samples),
        hasPrev,
        hasNext
      }),
      released
    )
  }

  const onPointerCancel = (
    event: PointerEvent<HTMLElement>
  ) => {
    if (gesture.current?.id === event.pointerId) cancel()
  }

  // True once for the click that follows a locked drag.
  const consumeClick = () => {
    const swallowed = swallowClick.current
    swallowClick.current = false
    return swallowed
  }

  return {
    drag,
    consumeClick,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel
    }
  }
}
