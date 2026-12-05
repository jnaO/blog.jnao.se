import { type JSONContent, Node } from '@tiptap/core'
import type { Token } from 'marked'
import { MEDIA_ORIGIN } from '@/constants'
import {
  formatClock,
  parseClock,
  roundToMilliseconds
} from '@/lib/clock'
import { SLUG_SOURCE } from '../postFile'
import {
  children,
  snippet,
  UnsupportedMarkdownError
} from '../supported'
import { VIDEO_ID_PREFIX } from '../videoPlayback'
import {
  assertSingleLine,
  containerStart,
  escapeRegExp
} from './container'
import {
  DEFAULT_FLOAT,
  DEFAULT_SIZE,
  IMAGE_LINE,
  layoutFromElement,
  layoutFromWords,
  layoutWords,
  unescapeAlt,
  writeAlt,
  writeSrc
} from './figure'

const START_PREFIX = 'start='

const SRC_SOURCE = `${escapeRegExp(MEDIA_ORIGIN)}/videos/${SLUG_SOURCE}/(${SLUG_SOURCE})\\.mp4`
const SRC_PATTERN = new RegExp(`^${SRC_SOURCE}$`)

// Open line, src line, image line, at most one caption line, closing `:::` line; the src line is any text until it is checked.
const videoPattern = (srcLine: string) =>
  new RegExp(
    String.raw`^:::video((?:[ \t][^\n]*)?)\n(${srcLine})\n${IMAGE_LINE}\n(?:([^\n]+)\n)?:::[ \t]*(?:\n|$)`
  )
const VIDEO_PATTERN = videoPattern(SRC_SOURCE)
const LOOSE_VIDEO_PATTERN = videoPattern(String.raw`[^\n]+`)

// The id is the file name of a src that matches SRC_PATTERN.
export const videoId = (src: string) => {
  const match = SRC_PATTERN.exec(src)
  if (!match) {
    throw new Error(
      `A video src must be ${MEDIA_ORIGIN}/videos/<slug>/<name>.mp4: "${src}"`
    )
  }
  return `${VIDEO_ID_PREFIX}${match[1]}`
}

// Reads the `start=<clock>` word as seconds to whole milliseconds, 0 without one; undefined for a second word or one that does not parse.
const readStart = (words: string[]) => {
  const starts = words.filter((word) =>
    word.startsWith(START_PREFIX)
  )
  if (starts.length > 1) return undefined
  if (starts.length === 0) return 0
  try {
    const seconds = parseClock(
      starts[0].slice(START_PREFIX.length)
    )
    return roundToMilliseconds(seconds)
  } catch {
    return undefined
  }
}

// A published data-start as seconds; anything not a positive finite number is 0.
const pastedStart = (value: string | null) => {
  const seconds = Number(value)
  return Number.isFinite(seconds) && seconds > 0
    ? roundToMilliseconds(seconds)
    : 0
}

// Throws when two videos in the post share a file name.
export const assertVideoIds = (tokens: Token[]) => {
  const seen = new Set<string>()
  const walk = (token: Token) => {
    if (token.type === 'video') {
      const id = videoId(token.src)
      if (seen.has(id)) {
        throw new UnsupportedMarkdownError(
          `video id "${id}" is used twice: "${snippet(token.raw)}"`
        )
      }
      seen.add(id)
    }
    for (const child of children(token)) walk(child)
  }
  for (const token of tokens) walk(token)
}

export const Video = Node.create({
  name: 'video',
  group: 'block',
  content: 'text*',
  marks: 'bold italic link code',

  addAttributes() {
    return {
      src: { default: null, rendered: false },
      poster: { default: null, rendered: false },
      alt: { default: '', rendered: false },
      size: { default: DEFAULT_SIZE, rendered: false },
      float: { default: DEFAULT_FLOAT, rendered: false },
      start: { default: 0, rendered: false },
      width: { default: null, rendered: false },
      height: { default: null, rendered: false }
    }
  },

  parseHTML() {
    return [
      {
        tag: 'figure.figure',
        contentElement: (element: HTMLElement) =>
          element.querySelector('figcaption') ??
          element.ownerDocument.createElement('figcaption'),
        getAttrs: (element) => {
          const video = element.querySelector('video')
          if (!video) return false
          return {
            src: video
              .getAttribute('src')
              ?.replace(/#.*$/, ''),
            poster: video.getAttribute('poster'),
            alt: video.getAttribute('aria-label') ?? '',
            ...layoutFromElement(element),
            start: pastedStart(
              element.getAttribute('data-start')
            )
          }
        }
      }
    ]
  },

  renderHTML({ node }) {
    const {
      src,
      poster,
      alt,
      size,
      float,
      start,
      width,
      height
    } = node.attrs
    return [
      'figure',
      {
        class: 'figure',
        'data-size': size,
        'data-float': float,
        ...(start > 0 ? { 'data-start': start } : {})
      },
      [
        'video',
        {
          src,
          poster,
          ...(alt ? { 'aria-label': alt } : {}),
          ...(width == null ? {} : { width }),
          ...(height == null ? {} : { height }),
          preload: 'none'
        }
      ],
      ...(node.childCount > 0 ? [['figcaption', 0]] : [])
    ]
  },

  markdownTokenizer: {
    name: 'video',
    level: 'block',
    start: containerStart('video'),
    tokenize: (src, _tokens, lexer) => {
      const loose = LOOSE_VIDEO_PATTERN.exec(src)
      if (!loose) return undefined
      const words = loose[1].trim().split(/\s+/)
      const start = readStart(words)
      if (start === undefined) {
        throw new UnsupportedMarkdownError(
          `video start must be a time like 1:42: "${words.filter((word) => word.startsWith(START_PREFIX)).join(' ')}"`
        )
      }
      const match = VIDEO_PATTERN.exec(src)
      if (!match) {
        throw new UnsupportedMarkdownError(
          `video src must be ${MEDIA_ORIGIN}/videos/<slug>/<name>.mp4: "${snippet(loose[2])}"`
        )
      }
      const [
        raw,
        ,
        videoSrc,
        ,
        alt,
        bracketPoster,
        barePoster,
        caption
      ] = match
      return {
        type: 'video',
        raw,
        words,
        start,
        alt: unescapeAlt(alt),
        src: videoSrc,
        poster: bracketPoster ?? barePoster,
        tokens: caption ? lexer.inlineTokens(caption) : []
      }
    }
  },

  parseMarkdown: (token, helpers) => {
    const node: JSONContent = {
      type: 'video',
      attrs: {
        src: token.src,
        poster: token.poster,
        alt: token.alt,
        ...layoutFromWords(token.words),
        start: token.start
      }
    }
    const content = helpers.parseInline(token.tokens ?? [])
    return content.length > 0 ? { ...node, content } : node
  },

  renderMarkdown: (node, helpers) => {
    const { src, poster, alt, size, float, start } =
      node.attrs ?? {}
    videoId(src ?? '')
    const open = [
      ':::video',
      ...layoutWords(size, float),
      start > 0 &&
        `${START_PREFIX}${formatClock(start, 'floor')}`
    ]
      .filter(Boolean)
      .join(' ')
    const caption = assertSingleLine(
      helpers.renderChildren(node.content ?? []),
      'video caption'
    )
    return [
      open,
      src,
      `![${writeAlt(alt ?? '')}](${writeSrc(poster ?? '')})`,
      caption,
      ':::'
    ]
      .filter(Boolean)
      .join('\n')
  }
})
