'use client'

import {
  type Ref,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import { playLabel, seekVideo } from '@/posts/videoPlayback'
import { Glyph } from './Glyph'
import { keptTime } from './keptTime'
import styles from './Lightbox.module.scss'
import type { LightboxItem } from './LightboxProvider'
import { afterNativePlayer } from './nativePlayer'

type VideoItem = Extract<LightboxItem, { kind: 'video' }>

export type VideoHandle = {
  // Brings back the poster and the glyph, as the end does.
  stop(): void
}

const ignore = () => undefined

// A video slide: the poster and a play glyph, sized like an image.
// The glyph plays the video in the slide with its controls; a pause
// keeps the frame and the controls, and the end or leaving the slide
// brings back the poster and the glyph. Every pause, the poster's
// return and the unmount write the time back through item.keep.
// onPlaying follows the video's play and pause events, and the
// video's state when iPhone's native player closes. onActive is true
// from the glyph's play until the poster returns.
export function ViewerVideo({
  item,
  current,
  onPlaying,
  onActive,
  ref
}: {
  item: VideoItem
  current: boolean
  onPlaying: (playing: boolean) => void
  onActive: (active: boolean) => void
  ref?: Ref<VideoHandle>
}) {
  const video = useRef<HTMLVideoElement>(null)
  const playButton = useRef<HTMLButtonElement>(null)
  const [playing, setPlaying] = useState(false)
  const wasPlaying = useRef(false)
  const { src, poster, alt, width, height, keep, startAt } =
    item

  const write = (element: HTMLVideoElement) => {
    const seconds = keptTime(element)
    if (seconds !== undefined) keep(seconds)
  }

  // load() shows the poster again and empties played.
  const toPoster = () => {
    const element = video.current
    if (!element) return
    write(element)
    element.pause()
    // load() drops the queued pause event.
    if (element.played.length > 0) element.load()
    onPlaying(false)
    onActive(false)
    setPlaying(false)
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: toPoster only reads refs and sets state
  useEffect(() => {
    if (!current) toPoster()
  }, [current])

  // biome-ignore lint/correctness/useExhaustiveDependencies: toPoster only reads refs and sets state
  useImperativeHandle(ref, () => ({ stop: toPoster }), [])

  const onNativePlayerExit = useEffectEvent(() => {
    const element = video.current
    if (!element) return
    const state = afterNativePlayer(element)
    if (state === 'poster') toPoster()
    else onPlaying(state === 'playing')
  })

  // iPhone fires webkitendfullscreen when its native video player
  // closes; React has no prop for it.
  useEffect(() => {
    const element = video.current
    if (!element) return
    const onExit = () => onNativePlayerExit()
    element.addEventListener('webkitendfullscreen', onExit)
    return () =>
      element.removeEventListener(
        'webkitendfullscreen',
        onExit
      )
  }, [])

  // biome-ignore lint/correctness/useExhaustiveDependencies: write only calls keep
  useEffect(() => {
    const element = video.current
    if (!element) return
    return () => write(element)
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
    setPlaying(true)
    onActive(true)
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
        controlsList="nofullscreen nodownload noremoteplayback noplaybackrate"
        disablePictureInPicture
        playsInline
        preload="metadata"
        aria-label={alt || undefined}
        data-sized={width && height ? true : undefined}
        onPlay={() => onPlaying(true)}
        onPause={(event) => {
          onPlaying(false)
          write(event.currentTarget)
        }}
        onEnded={toPoster}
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
