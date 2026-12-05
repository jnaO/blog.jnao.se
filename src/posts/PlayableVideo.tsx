'use client'

import { useEffect, useRef, useState } from 'react'
import styles from './PlayableVideo.module.scss'
import { seekVideo } from './videoPlayback'

type Props = {
  src: string
  poster: string
  alt?: string
  width?: number
  height?: number
  // Seconds into the video that a play starts at.
  start: number
}

// static: the server render and the first client render, with native controls. ready: controls off and the play mark shown. played: controls on for good.
type Phase = 'static' | 'ready' | 'played'

export function PlayableVideo({
  src,
  poster,
  alt,
  width,
  height,
  start
}: Props) {
  const [phase, setPhase] = useState<Phase>('static')
  const videoRef = useRef<HTMLVideoElement>(null)
  const targetRef = useRef(start)
  const focusAfterPlay = useRef(false)

  useEffect(() => {
    const video = videoRef.current
    const started =
      video !== null &&
      (!video.paused || video.played.length > 0)
    setPhase(started ? 'played' : 'ready')
  }, [])

  useEffect(() => {
    if (phase === 'played' && focusAfterPlay.current) {
      focusAfterPlay.current = false
      videoRef.current?.focus()
    }
  }, [phase])

  const play = () => {
    const video = videoRef.current
    if (!video) return
    seekVideo(video, targetRef.current)
    video.play().catch(() => undefined)
    focusAfterPlay.current = true
    setPhase('played')
  }

  return (
    <div className={styles.frame}>
      {/* biome-ignore lint/a11y/useMediaCaption: a post video has no caption track */}
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        width={width}
        height={height}
        controls={phase !== 'ready'}
        preload="none"
        playsInline
        aria-label={alt || undefined}
        onPlay={() => setPhase('played')}
      />
      {phase === 'ready' && (
        <button
          type="button"
          className={styles.mark}
          aria-label={
            alt ? `Play video: ${alt}` : 'Play video'
          }
          onClick={play}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path d="M6 3.5v17l14-8.5z" />
          </svg>
        </button>
      )}
    </div>
  )
}
