'use client'

import { useEffect, useRef, useState } from 'react'
import { seekVideo } from '@/posts/videoPlayback'
import styles from './Editor.module.scss'
import {
  PREVIEW_FAILED,
  previewLabel,
  previewState
} from './posterPreview'

// The frame at `seconds` of the published video, over the poster: a muted copy of the video, visible with its label only while it shows that frame (previewState); a load error replaces both with PREVIEW_FAILED.
export function PosterFramePreview({
  src,
  seconds
}: {
  src: string
  seconds: number
}) {
  const video = useRef<HTMLVideoElement>(null)
  const [reached, setReached] = useState<number>()
  const [failed, setFailed] = useState(false)
  const state = previewState(reached, seconds, failed)

  useEffect(() => {
    if (video.current) seekVideo(video.current, seconds)
  }, [seconds])

  const record = () => {
    if (video.current) setReached(video.current.currentTime)
  }

  return (
    <div className={styles.posterPreview}>
      <video
        ref={video}
        src={src}
        muted
        playsInline
        preload="auto"
        aria-hidden="true"
        tabIndex={-1}
        data-ready={state === 'shown' || undefined}
        onSeeked={record}
        onLoadedData={record}
        onError={() => setFailed(true)}
      />
      {state === 'shown' && (
        <p className={styles.previewLabel}>
          {previewLabel(seconds)}
        </p>
      )}
      {state === 'failed' && (
        <p className={styles.previewLabel}>
          {PREVIEW_FAILED}
        </p>
      )}
    </div>
  )
}
