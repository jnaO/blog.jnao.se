import { type JSONContent, Node } from '@tiptap/core'
import {
  assertSingleLine,
  containerStart
} from './container'

export const FIGURE_SIZES = [
  'column',
  'wide',
  'full'
] as const
export type FigureSize = (typeof FIGURE_SIZES)[number]

export const FIGURE_FLOATS = [
  'none',
  'left',
  'right'
] as const
export type FigureFloat = (typeof FIGURE_FLOATS)[number]

export const DEFAULT_SIZE: FigureSize = 'column'
export const DEFAULT_FLOAT: FigureFloat = 'none'

export const pick = <T extends string>(
  values: readonly T[],
  candidates: readonly (string | null | undefined)[],
  fallback: T
): T =>
  values.find((value) => candidates.includes(value)) ??
  fallback

export const escapeAlt = (alt: string) =>
  alt.replace(/[\\\]]/g, '\\$&')

export const unescapeAlt = (alt: string) =>
  alt.replace(/\\([\s\S])/g, '$1')

export const writeAlt = (alt: string) =>
  escapeAlt(alt.replace(/\s*[\r\n]+\s*/g, ' '))

// A src with whitespace or parentheses is written as `<src>`.
export const writeSrc = (src: string) => {
  if (!src || /[<>\r\n]/.test(src)) {
    throw new Error(
      `An image src must be non-empty, without <, > or line breaks: "${src}"`
    )
  }
  return /[\s()]/.test(src) ? `<${src}>` : src
}

// An image line; groups: alt, `<src>`, bare src.
export const IMAGE_LINE = String.raw`!\[((?:\\[^\n]|[^\\\]\n])*)\]\((?:<([^<>\n]+)>|([^\s)<>]+))\)`

// Open line, image line, at most one caption line, closing `:::` line.
const FIGURE_PATTERN = new RegExp(
  String.raw`^:::figure((?:[ \t][^\n]*)?)\n${IMAGE_LINE}\n(?:([^\n]+)\n)?:::[ \t]*(?:\n|$)`
)

// Size and float from the words of an open line.
export const layoutFromWords = (words: string[]) => ({
  size: pick(FIGURE_SIZES, words, DEFAULT_SIZE),
  float: pick(FIGURE_FLOATS, words, DEFAULT_FLOAT)
})

// Size and float from a published figure's data attributes.
export const layoutFromElement = (element: Element) => ({
  size: pick(
    FIGURE_SIZES,
    [element.getAttribute('data-size')],
    DEFAULT_SIZE
  ),
  float: pick(
    FIGURE_FLOATS,
    [element.getAttribute('data-float')],
    DEFAULT_FLOAT
  )
})

// The open line's size and float words, defaults omitted.
export const layoutWords = (
  size: string,
  float: string
) => [
  size !== DEFAULT_SIZE && size,
  float !== DEFAULT_FLOAT && float
]

export const Figure = Node.create({
  name: 'figure',
  group: 'block',
  content: 'text*',
  marks: 'bold italic link code',

  addAttributes() {
    return {
      src: { default: null, rendered: false },
      alt: { default: '', rendered: false },
      size: { default: DEFAULT_SIZE, rendered: false },
      float: { default: DEFAULT_FLOAT, rendered: false },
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
          const img = element.querySelector('img')
          if (!img) return false
          return {
            src: img.getAttribute('src'),
            alt: img.getAttribute('alt') ?? '',
            ...layoutFromElement(element)
          }
        }
      }
    ]
  },

  renderHTML({ node }) {
    const { src, alt, size, float, width, height } =
      node.attrs
    return [
      'figure',
      {
        class: 'figure',
        'data-size': size,
        'data-float': float
      },
      [
        'img',
        {
          src,
          alt,
          ...(width == null ? {} : { width }),
          ...(height == null ? {} : { height }),
          loading: 'lazy'
        }
      ],
      ...(node.childCount > 0 ? [['figcaption', 0]] : [])
    ]
  },

  markdownTokenizer: {
    name: 'figure',
    level: 'block',
    start: containerStart('figure'),
    tokenize: (src, _tokens, lexer) => {
      const match = FIGURE_PATTERN.exec(src)
      if (!match) return undefined
      const [
        raw,
        words,
        alt,
        bracketSrc,
        bareSrc,
        caption
      ] = match
      return {
        type: 'figure',
        raw,
        words: words.trim().split(/\s+/),
        alt: unescapeAlt(alt),
        src: bracketSrc ?? bareSrc,
        tokens: caption ? lexer.inlineTokens(caption) : []
      }
    }
  },

  parseMarkdown: (token, helpers) => {
    const node: JSONContent = {
      type: 'figure',
      attrs: {
        src: token.src,
        alt: token.alt,
        ...layoutFromWords(token.words)
      }
    }
    const content = helpers.parseInline(token.tokens ?? [])
    return content.length > 0 ? { ...node, content } : node
  },

  renderMarkdown: (node, helpers) => {
    const { src, alt, size, float } = node.attrs ?? {}
    const open = [':::figure', ...layoutWords(size, float)]
      .filter(Boolean)
      .join(' ')
    const caption = assertSingleLine(
      helpers.renderChildren(node.content ?? []),
      'figure caption'
    )
    return [
      open,
      `![${writeAlt(alt ?? '')}](${writeSrc(src ?? '')})`,
      caption,
      ':::'
    ]
      .filter(Boolean)
      .join('\n')
  }
})
