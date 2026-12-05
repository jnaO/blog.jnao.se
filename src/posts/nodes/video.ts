import { type JSONContent, Node } from '@tiptap/core'
import type { Token } from 'marked'
import { MEDIA_ORIGIN } from '@/constants'
import { formatClock, parseClock } from '@/lib/clock'
import { SLUG_SOURCE } from '../postFile'
import {
  children,
  snippet,
  UnsupportedMarkdownError
} from '../supported'
import {
  assertSingleLine,
  containerStart,
  escapeRegExp
} from './container'
import {
  FIGURE_FLOATS,
  FIGURE_SIZES,
  type FigureFloat,
  type FigureSize,
  pick,
  unescapeAlt,
  writeAlt,
  writeSrc
} from './figure'

const DEFAULT_SIZE: FigureSize = 'column'
const DEFAULT_FLOAT: FigureFloat = 'none'
const START_PREFIX = 'start='
const ID_PREFIX = 'video-'

const SRC_SOURCE = `${escapeRegExp(MEDIA_ORIGIN)}/videos/${SLUG_SOURCE}/(${SLUG_SOURCE})\\.mp4`
const SRC_PATTERN = new RegExp(`^${SRC_SOURCE}$`)

// Open line, src line, poster line, at most one caption line, closing `:::` line.
const VIDEO_PATTERN = new RegExp(
  `^:::video((?:[ \\t][^\\n]*)?)\\n(${SRC_SOURCE})\\n!\\[((?:\\\\[^\\n]|[^\\\\\\]\\n])*)\\]\\((?:<([^<>\\n]+)>|([^\\s)<>]+))\\)\\n(?:([^\\n]+)\\n)?:::[ \\t]*(?:\\n|$)`
)

// The id is the file name of a src that matches SRC_PATTERN.
export const videoId = (src: string) => {
  const match = SRC_PATTERN.exec(src)
  if (!match) {
    throw new Error(
      `A video src must be ${MEDIA_ORIGIN}/videos/<slug>/<name>.mp4: "${src}"`
    )
  }
  return `${ID_PREFIX}${match[1]}`
}

// Reads the `start=<clock>` word as seconds, 0 without one; null for a second word or one that does not parse.
const readStart = (words: string[]) => {
  const starts = words.filter((word) =>
    word.startsWith(START_PREFIX)
  )
  if (starts.length > 1) return null
  if (starts.length === 0) return 0
  try {
    return parseClock(starts[0].slice(START_PREFIX.length))
  } catch {
    return null
  }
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
            src: video.getAttribute('src'),
            poster: video.getAttribute('poster'),
            alt: video.getAttribute('aria-label') ?? '',
            size: pick(
              FIGURE_SIZES,
              [element.getAttribute('data-size')],
              DEFAULT_SIZE
            ),
            float: pick(
              FIGURE_FLOATS,
              [element.getAttribute('data-float')],
              DEFAULT_FLOAT
            ),
            start:
              Number(
                element.getAttribute('data-start') ?? 0
              ) || 0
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
      const match = VIDEO_PATTERN.exec(src)
      if (!match) return undefined
      const [
        raw,
        wordsText,
        videoSrc,
        ,
        alt,
        bracketPoster,
        barePoster,
        caption
      ] = match
      const words = wordsText.trim().split(/\s+/)
      const start = readStart(words)
      if (start === null) return undefined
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
        size: pick(FIGURE_SIZES, token.words, DEFAULT_SIZE),
        float: pick(
          FIGURE_FLOATS,
          token.words,
          DEFAULT_FLOAT
        ),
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
      size !== DEFAULT_SIZE && size,
      float !== DEFAULT_FLOAT && float,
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
