'use client'

import {
  type ReactNode,
  use,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import {
  ExpandButton,
  expandLabel
} from '@/lightbox/ExpandButton'
import { LightboxContext } from '@/lightbox/LightboxProvider'
import { PrintedImage } from '@/print/PrintedImage'
import { FADE_MS } from '@/print/reveal'
import styles from './PlayableVideo.module.scss'
import {
  enterFullscreen,
  exitFullscreen,
  postVideoPreload,
  startsFullscreen
} from './videoFullscreen'
import {
  isRepeatHashClick,
  parseVideoHash,
  pauseUnlessStarted,
  playLabel,
  restoresScroll,
  seekVideo,
  videoTarget
} from './videoPlayback'

type Props = {
  // The id of the figure around the video.
  id: string
  src: string
  poster: string
  alt?: string
  width?: number
  height?: number
  // Seconds into the video that a play starts at.
  start: number
  // Shown in the viewer; not rendered here.
  caption?: ReactNode
}

// static: the server render and the first client render, with native controls. ready: controls off and the play mark shown. played: controls on for good.
type Phase = 'static' | 'ready' | 'played'

// Unmounts the print if its fade never settles (requestAnimationFrame paused).
const PRINT_FALLBACK_MS = FADE_MS * 10

// True until the first mount-time follow of the document load; the navigation type describes only that load.
let firstLoad = true

export function PlayableVideo({
  id,
  src,
  poster,
  alt,
  width,
  height,
  start,
  caption
}: Props) {
  const lightbox = use(LightboxContext)
  const [phase, setPhase] = useState<Phase>('static')
  const [printed, setPrinted] = useState(false)
  const [preload, setPreload] = useState<
    'none' | 'metadata'
  >('none')
  const phaseRef = useRef(phase)
  const frameRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const printRef = useRef<HTMLDivElement>(null)
  const targetRef = useRef(start)
  const focusAfterPlay = useRef(false)
  const pendingSeek = useRef(false)

  useLayoutEffect(() => {
    const element = frameRef.current
    if (!lightbox || !element) return
    return lightbox.register(element, {
      kind: 'video',
      src,
      poster,
      alt,
      width,
      height,
      caption,
      startAt: () => {
        const video = videoRef.current
        return video && phaseRef.current === 'played'
          ? video.currentTime
          : targetRef.current
      },
      keep: (seconds) => {
        targetRef.current = seconds
        const video = videoRef.current
        if (video && phaseRef.current === 'played')
          seekVideo(video, seconds)
      }
    })
  }, [lightbox, src, poster, alt, width, height, caption])

  useEffect(() => {
    const video = videoRef.current
    const started =
      video !== null &&
      (!video.paused || video.played.length > 0)
    setPhase(started ? 'played' : 'ready')
    setPrinted(!started)
  }, [])

  useEffect(() => {
    const coarse = matchMedia('(pointer: coarse)')
    const landscape = matchMedia('(orientation: landscape)')
    const update = () =>
      setPreload(
        postVideoPreload({
          coarse: coarse.matches,
          landscape: landscape.matches
        })
      )
    update()
    landscape.addEventListener('change', update)
    return () =>
      landscape.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (phase !== 'played' || !printed) return
    const timer = setTimeout(
      () => setPrinted(false),
      PRINT_FALLBACK_MS
    )
    return () => clearTimeout(timer)
  }, [phase, printed])

  useEffect(() => {
    phaseRef.current = phase
  }, [phase])

  useEffect(() => {
    const follow = (scroll = true) => {
      const hit = parseVideoHash(window.location.hash)
      targetRef.current = videoTarget(
        hit,
        id,
        start,
        targetRef.current
      )
      if (hit?.id !== id) {
        if (hit) pendingSeek.current = false
        return
      }
      if (scroll && hit.seconds !== undefined)
        frameRef.current?.scrollIntoView()
      const video = videoRef.current
      if (!video) return
      if (phaseRef.current === 'played')
        seekVideo(video, targetRef.current)
      else
        pendingSeek.current =
          video.paused && video.played.length === 0
    }
    const followRepeatClick = (event: MouseEvent) => {
      const link =
        event.target instanceof Element
          ? event.target.closest('a')
          : null
      if (
        link &&
        isRepeatHashClick(event, link, window.location)
      )
        follow()
    }
    const [navigation] = performance.getEntriesByType(
      'navigation'
    ) as PerformanceNavigationTiming[]
    follow(!(firstLoad && restoresScroll(navigation?.type)))
    queueMicrotask(() => {
      firstLoad = false
    })
    const onHashChange = () => follow()
    window.addEventListener('hashchange', onHashChange)
    document.addEventListener('click', followRepeatClick)
    return () => {
      window.removeEventListener('hashchange', onHashChange)
      document.removeEventListener(
        'click',
        followRepeatClick
      )
    }
  }, [id, start])

  useEffect(() => {
    const onPlay = (event: Event) =>
      pauseUnlessStarted(videoRef.current, event.target)
    document.addEventListener('playing', onPlay, true)
    return () =>
      document.removeEventListener('playing', onPlay, true)
  }, [])

  useEffect(() => {
    if (phase !== 'played') return
    const byMark = focusAfterPlay.current
    focusAfterPlay.current = false
    if (byMark) videoRef.current?.focus()
    else if (pendingSeek.current && videoRef.current)
      seekVideo(videoRef.current, targetRef.current)
    pendingSeek.current = false
  }, [phase])

  const play = () => {
    const video = videoRef.current
    if (!video) return
    seekVideo(video, targetRef.current)
    video.play().catch(() => undefined)
    if (
      startsFullscreen({
        coarse: matchMedia('(pointer: coarse)').matches,
        landscape: matchMedia('(orientation: landscape)')
          .matches
      })
    )
      enterFullscreen(video, document)
    focusAfterPlay.current = true
    setPhase('played')
  }

  return (
    <div className={styles.frame} ref={frameRef}>
      {/* biome-ignore lint/a11y/useMediaCaption: a post video has no caption track */}
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        width={width}
        height={height}
        controls={phase !== 'ready'}
        preload={preload}
        playsInline
        aria-label={alt || undefined}
        onPlay={() => {
          if (
            printRef.current?.contains(
              document.activeElement
            )
          )
            focusAfterPlay.current = true
          setPhase('played')
        }}
        onEnded={(event) =>
          exitFullscreen(event.currentTarget, document)
        }
      />
      {printed && (
        <div
          ref={printRef}
          className={styles.print}
          inert={phase === 'played'}
          data-leaving={phase === 'played' || undefined}
        >
          <PrintedImage
            src={poster}
            alt={alt ?? ''}
            width={width}
            height={height}
            loading="lazy"
            clean={phase === 'played'}
            onSettled={
              phase === 'played'
                ? () => setPrinted(false)
                : undefined
            }
          >
            {phase === 'ready' && (
              <button
                type="button"
                className={styles.mark}
                aria-label={playLabel(alt)}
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
          </PrintedImage>
        </div>
      )}
      {lightbox && (
        <ExpandButton
          label={expandLabel('video', alt)}
          onClick={() => {
            videoRef.current?.pause()
            if (frameRef.current)
              lightbox.open(frameRef.current)
          }}
        />
      )}
    </div>
  )
}
