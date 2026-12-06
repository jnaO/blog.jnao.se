'use client'

import { useEffect, useRef, useState } from 'react'
import { seekVideo } from '@/posts/videoPlayback'
import styles from './Editor.module.scss'
import { previewLabel } from './posterPreview'

// The frame at `seconds` of the published video, over the poster: a muted copy of the video, hidden until it has seeked to a typed time. Its label says the frame is not kept until Set poster.
export function PosterFramePreview({
  src,
  seconds
}: {
  src: string
  seconds: number
}) {
  const video = useRef<HTMLVideoElement>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (video.current) seekVideo(video.current, seconds)
  }, [seconds])

  const showIfThere = () => {
    const element = video.current
    if (
      element &&
      Math.abs(element.currentTime - seconds) < 0.05
    )
      setReady(true)
  }

  return (
    <div className={styles.posterPreview}>
      {/* biome-ignore lint/a11y/useMediaCaption: a silent preview frame, hidden from assistive technology */}
      <video
        ref={video}
        src={src}
        muted
        playsInline
        preload="auto"
        aria-hidden="true"
        tabIndex={-1}
        data-ready={ready || undefined}
        onSeeked={showIfThere}
        onLoadedData={showIfThere}
      />
      <p className={styles.previewLabel}>
        {previewLabel(seconds)}
      </p>
    </div>
  )
}
