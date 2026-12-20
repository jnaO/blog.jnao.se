'use client'

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import {
  enterFullscreen,
  exitFullscreen
} from '@/posts/videoFullscreen'
import { playLabel, seekVideo } from '@/posts/videoPlayback'
import { Glyph } from './Glyph'
import { keptTime } from './keptTime'
import styles from './Lightbox.module.scss'
import type { LightboxItem } from './LightboxProvider'

type VideoItem = Extract<LightboxItem, { kind: 'video' }>

const ignore = () => undefined

// A video slide: the poster and a play glyph, sized like an image.
// The glyph plays the video with its controls and puts the <video>
// into fullscreen; leaving that fullscreen, the end, or leaving the
// slide pauses it and shows the glyph again. Every pause and the
// unmount write the time back through item.keep.
export function ViewerVideo({
  item,
  current
}: {
  item: VideoItem
  current: boolean
}) {
  const video = useRef<HTMLVideoElement>(null)
  const playButton = useRef<HTMLButtonElement>(null)
  const [playing, setPlaying] = useState(false)
  const wasPlaying = useRef(false)
  const { src, poster, alt, width, height, keep, startAt } =
    item

  const stop = () => {
    video.current?.pause()
    setPlaying(false)
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: stop only sets state and pauses
  useEffect(() => {
    if (!current) stop()
  }, [current])

  // biome-ignore lint/correctness/useExhaustiveDependencies: stop only sets state and pauses
  useEffect(() => {
    const element = video.current
    if (!element) return
    const write = () => {
      const seconds = keptTime(element)
      if (seconds !== undefined) keep(seconds)
    }
    const onFullscreenChange = () => {
      if (document.fullscreenElement !== element) stop()
    }
    element.addEventListener('pause', write)
    element.addEventListener(
      'fullscreenchange',
      onFullscreenChange
    )
    // iPhone's video-only fullscreen fires no fullscreenchange.
    element.addEventListener('webkitendfullscreen', stop)
    return () => {
      element.removeEventListener('pause', write)
      element.removeEventListener(
        'fullscreenchange',
        onFullscreenChange
      )
      element.removeEventListener(
        'webkitendfullscreen',
        stop
      )
      write()
    }
  }, [keep])

  // The video takes focus once its controls render, and gives it back
  // to the glyph when they go.
  useLayoutEffect(() => {
    const element = video.current
    if (playing) element?.focus()
    else if (wasPlaying.current) {
      const active = document.activeElement
      if (
        active === element ||
        active === document.body ||
        active === null
      )
        playButton.current?.focus()
    }
    wasPlaying.current = playing
  }, [playing])

  const play = () => {
    const element = video.current
    if (!element) return
    if (element.played.length === 0)
      seekVideo(element, startAt())
    element.play().catch(ignore)
    // After play(): requestFullscreen consumes the user activation.
    enterFullscreen(element, document)
    setPlaying(true)
  }

  return (
    <>
      {/* biome-ignore lint/a11y/useMediaCaption: a post video has no caption track */}
      <video
        ref={video}
        className={styles.image}
        src={src}
        poster={poster}
        width={width}
        height={height}
        controls={playing}
        playsInline
        preload="metadata"
        aria-label={alt || undefined}
        data-sized={width && height ? true : undefined}
        onEnded={(event) => {
          exitFullscreen(event.currentTarget, document)
          stop()
        }}
      />
      {!playing && (
        <button
          ref={playButton}
          type="button"
          className={styles.play}
          aria-label={playLabel(alt)}
          onClick={play}
        >
          <Glyph name="play" />
        </button>
      )}
    </>
  )
}
