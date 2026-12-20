import {
  parseClock,
  roundToMilliseconds
} from '@/lib/clock'

// Metadata is loaded from this readyState (HTMLMediaElement.HAVE_METADATA).
const HAVE_METADATA = 1

export type SeekableMedia = {
  currentTime: number
  readonly readyState: number
  addEventListener(
    type: 'loadedmetadata',
    listener: () => void,
    options: { once: true }
  ): void
}

// Before metadata a set time is only a default playback start position, which a target of 0 does not survive: the media's #t= start applies, and currentTime reads 0 before and after a set of 0. The same time is set again once metadata arrives.
export const seekVideo = (
  media: SeekableMedia,
  seconds: number
) => {
  const early = media.readyState < HAVE_METADATA
  if (!early && media.currentTime === seconds) return
  media.currentTime = seconds
  if (!early) return
  media.addEventListener(
    'loadedmetadata',
    () => {
      if (media.currentTime !== seconds)
        media.currentTime = seconds
    },
    { once: true }
  )
}

export type PausableMedia = {
  readonly paused: boolean
  pause(): void
}

// Pauses own when it is playing and the media that started is a different object.
export const pauseUnlessStarted = (
  own: PausableMedia | null,
  started: unknown
) => {
  if (own && own !== started && !own.paused) own.pause()
}

// The play button's label.
export const playLabel = (alt?: string) =>
  alt ? `Play video: ${alt}` : 'Play video'

export const VIDEO_ID_PREFIX = 'video-'

const decode = (text: string) => {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}

// Reads #video-<stem> and #video-<stem>@<clock>; a time that does not parse leaves out seconds.
export const parseVideoHash = (
  hash: string
): { id: string; seconds?: number } | undefined => {
  const text = decode(hash.replace(/^#/, ''))
  if (!text.startsWith(VIDEO_ID_PREFIX)) return undefined
  const at = text.indexOf('@')
  if (at === -1) return { id: text }
  const id = text.slice(0, at)
  try {
    return {
      id,
      seconds: roundToMilliseconds(
        parseClock(text.slice(at + 1))
      )
    }
  } catch {
    return { id }
  }
}

type Place = {
  origin: string
  pathname: string
  search: string
  hash: string
}

type ClickLike = {
  button: number
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  defaultPrevented: boolean
}

// A primary, unmodified click on a link to the hash already in the address bar: the browser fires no hashchange for it.
export const isRepeatHashClick = (
  click: ClickLike,
  link: Place,
  page: Place
) =>
  click.button === 0 &&
  !click.metaKey &&
  !click.ctrlKey &&
  !click.shiftKey &&
  !click.altKey &&
  !click.defaultPrevented &&
  link.hash !== '' &&
  link.hash === page.hash &&
  link.origin === page.origin &&
  link.pathname === page.pathname &&
  link.search === page.search

// The target a play starts at: the hash time when the hash names this video, the block's start when it names another video, else the current target (a hash that names no video leaves it alone).
export const videoTarget = (
  hit: { id: string; seconds?: number } | undefined,
  id: string,
  start: number,
  current: number
) => {
  if (!hit) return current
  return hit.id === id ? (hit.seconds ?? start) : start
}

// Navigation types after which the browser restores the scroll position.
export const restoresScroll = (type: string | undefined) =>
  type === 'reload' || type === 'back_forward'
