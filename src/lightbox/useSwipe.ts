'use client'

import { type PointerEvent, useEffect, useRef } from 'react'
import {
  type Axis,
  CONTROL_STRIP,
  inControlStrip,
  lockAxis,
  lockAxisOverControls,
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
  lock: typeof lockAxis
  width: number
  height: number
  samples: Sample[]
}

const MAX_SAMPLES = 12

// Where a press lands: 'strip' on the control strip of a video showing
// its controls, 'controls' elsewhere on such a video.
const pressTarget = (
  event: PointerEvent<HTMLElement>
): 'strip' | 'controls' | 'other' => {
  const video =
    event.target instanceof Element
      ? event.target.closest('video')
      : null
  if (!video?.controls) return 'other'
  return inControlStrip(
    event.clientY,
    video.getBoundingClientRect(),
    CONTROL_STRIP
  )
    ? 'strip'
    : 'controls'
}

// Touch and pen drags on one element (gesture.ts). Once a drag locks
// an axis, onDrag gets the latest drag once per animation frame, and
// undefined when it ends, before onRelease. A second pointer cancels
// the drag. A press on the control strip of a video showing its
// controls is not a drag; elsewhere on that video a drag locks by
// lockAxisOverControls. A drag that locked an axis captures the
// pointer and swallows the click that follows it (consumeClick); a tap
// that never locked stays a click.
export function useSwipe({
  hasPrev,
  hasNext,
  onDrag,
  onRelease
}: {
  hasPrev: boolean
  hasNext: boolean
  onDrag: (drag: Drag | undefined) => void
  onRelease: (outcome: Outcome, drag: Drag) => void
}) {
  const gesture = useRef<Gesture>(undefined)
  const swallowClick = useRef(false)
  const latest = useRef<Drag>(undefined)
  const frame = useRef(0)

  const stopFrames = () => {
    cancelAnimationFrame(frame.current)
    frame.current = 0
    latest.current = undefined
  }

  useEffect(
    () => () => cancelAnimationFrame(frame.current),
    []
  )

  const cancel = () => {
    gesture.current = undefined
    stopFrames()
    onDrag(undefined)
  }

  const onPointerDown = (
    event: PointerEvent<HTMLElement>
  ) => {
    if (event.pointerType === 'mouse') return
    if (gesture.current) return cancel()
    const target = pressTarget(event)
    if (target === 'strip') return
    swallowClick.current = false
    gesture.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      lock:
        target === 'controls'
          ? lockAxisOverControls
          : lockAxis,
      width: 0,
      height: 0,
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
      current.axis = current.lock(dx, dy)
      if (!current.axis) return
      event.currentTarget.setPointerCapture(event.pointerId)
      const { width, height } =
        event.currentTarget.getBoundingClientRect()
      current.width = width
      current.height = height
    }
    latest.current = {
      axis: current.axis,
      dx,
      dy,
      width: current.width,
      height: current.height
    }
    if (!frame.current)
      frame.current = requestAnimationFrame(() => {
        frame.current = 0
        if (latest.current) onDrag(latest.current)
      })
  }

  const onPointerUp = (
    event: PointerEvent<HTMLElement>
  ) => {
    const current = gesture.current
    if (current?.id !== event.pointerId) return
    gesture.current = undefined
    if (!current.axis) return
    swallowClick.current = true
    const released: Drag = {
      axis: current.axis,
      dx: event.clientX - current.x,
      dy: event.clientY - current.y,
      width: current.width,
      height: current.height
    }
    stopFrames()
    onDrag(undefined)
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
    consumeClick,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel
    }
  }
}
