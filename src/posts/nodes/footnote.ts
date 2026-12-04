import {
  type JSONContent,
  type MarkdownToken,
  Node
} from '@tiptap/core'
import { assertSingleLine } from './container'

// One definition line: `[^label]: text`, indented at most three spaces.
const DEFINITION =
  /^ {0,3}\[\^([^\s[\]]+)\]:[ \t]*([^\n]*)(?:\n|$)/

// A line that starts a block: heading, container, definition, quote, list item or rule.
const BLOCK_START =
  / {0,3}(?:#|:::|\[[^\]\n]+\]:|>|[-+*][ \t]|\d{1,9}[.)][ \t]|(?:[-*_][ \t]*){3,}(?:\n|$))/

// A non-blank line that does not start a block.
const CONTINUATION = new RegExp(
  `^(?![ \\t]*(?:\\n|$))(?!${BLOCK_START.source})[^\\n]*(?:\\n|$)`
)

const BLANK_LINES = /^(?:[ \t]*\n)+/

const REFERENCE = /^\[\^([^\s[\]]+)\](?!\()/

const LABEL = /^[^\s[\]]+$/

// U+21A9 followed by U+FE0E, the text presentation selector.
const BACKLINK = '\u21A9\uFE0E'

const numberFrom = (value: string | null | undefined) => {
  const number = Number.parseInt(value ?? '', 10)
  return Number.isNaN(number) ? null : number
}

const requireNumber = (node: {
  attrs: Record<string, unknown>
}) => {
  const { number, label } = node.attrs
  if (typeof number !== 'number') {
    throw new Error(
      `footnote [^${label}] has no number; render a document that went through parseMarkdown`
    )
  }
  return number
}

const writeLabel = (label: unknown) => {
  if (typeof label !== 'string' || !LABEL.test(label)) {
    throw new Error(
      `A footnote label must be non-empty, without whitespace, [ or ]: "${label}"`
    )
  }
  return label
}

export const FootnoteReference = Node.create({
  name: 'footnoteReference',
  group: 'inline',
  inline: true,
  atom: true,

  addAttributes() {
    return {
      label: { default: null, rendered: false },
      number: { default: null, rendered: false }
    }
  },

  parseHTML() {
    return [
      {
        tag: 'sup.footnote-ref',
        getAttrs: (element) => {
          const text = element.textContent?.trim()
          return {
            label: text || null,
            number: numberFrom(text)
          }
        }
      }
    ]
  },

  renderHTML({ node }) {
    const number = requireNumber(node)
    return [
      'sup',
      { class: 'footnote-ref' },
      [
        'a',
        {
          href: `#fn-${number}`,
          id: `fnref-${number}`,
          'aria-label': `Footnote ${number}`
        },
        String(number)
      ]
    ]
  },

  markdownTokenizer: {
    name: 'footnoteReference',
    level: 'inline',
    start: (src: string) => src.indexOf('[^'),
    tokenize: (src) => {
      const match = REFERENCE.exec(src)
      if (!match) return undefined
      return {
        type: 'footnoteReference',
        raw: match[0],
        label: match[1]
      }
    }
  },

  parseMarkdown: (token) => ({
    type: 'footnoteReference',
    attrs: { label: token.label }
  }),

  renderMarkdown: (node) =>
    `[^${writeLabel(node.attrs?.label)}]`
})

export const Footnotes = Node.create({
  name: 'footnotes',
  group: 'block',
  content: 'footnote+',

  parseHTML() {
    return [
      { tag: 'section.footnotes', contentElement: 'ol' }
    ]
  },

  renderHTML() {
    return [
      'section',
      { class: 'footnotes', 'aria-label': 'Footnotes' },
      ['ol', 0]
    ]
  },

  markdownTokenizer: {
    name: 'footnotes',
    level: 'block',
    // Marked ends an open paragraph at the index this returns.
    start: (src: string) =>
      src.search(/^ {0,3}\[\^[^\s[\]]+\]:/m),
    tokenize: (src, _tokens, lexer) => {
      const notes: MarkdownToken[] = []
      let rest = src
      let raw = ''
      for (;;) {
        const definition = DEFINITION.exec(rest)
        if (!definition) break
        let noteRaw = definition[0]
        const lines = [definition[2]]
        rest = rest.slice(definition[0].length)
        for (
          let line = CONTINUATION.exec(rest);
          line;
          line = CONTINUATION.exec(rest)
        ) {
          noteRaw += line[0]
          lines.push(line[0].replace(/\n$/, ''))
          rest = rest.slice(line[0].length)
        }
        const text = lines.join('\n').trim()
        notes.push({
          type: 'footnote',
          raw: noteRaw,
          label: definition[1],
          text,
          tokens: lexer.inlineTokens(text)
        })
        raw += noteRaw
        const blank = BLANK_LINES.exec(rest)
        if (
          !blank ||
          !DEFINITION.test(rest.slice(blank[0].length))
        )
          break
        raw += blank[0]
        rest = rest.slice(blank[0].length)
      }
      if (notes.length === 0) return undefined
      return { type: 'footnotes', raw, tokens: notes }
    }
  },

  parseMarkdown: (token, helpers) => ({
    type: 'footnotes',
    content: helpers.parseChildren(token.tokens ?? [])
  }),

  renderMarkdown: (node, helpers) =>
    helpers.renderChildren(node.content ?? [], '\n\n')
})

export const Footnote = Node.create({
  name: 'footnote',
  content: 'text*',
  marks: 'bold italic link code',

  addAttributes() {
    return {
      label: { default: null, rendered: false },
      number: { default: null, rendered: false }
    }
  },

  parseHTML() {
    return [
      {
        tag: 'section.footnotes li',
        priority: 60,
        contentElement: 'p',
        getAttrs: (element) => {
          const number = numberFrom(
            element.getAttribute('id')?.replace(/^fn-/, '')
          )
          return {
            label: number == null ? null : String(number),
            number
          }
        }
      }
    ]
  },

  // ProseMirror's content hole must be the only child of its element.
  renderHTML({ node }) {
    const number = requireNumber(node)
    return [
      'li',
      { id: `fn-${number}` },
      ['p', 0],
      [
        'a',
        {
          class: 'footnote-backref',
          href: `#fnref-${number}`,
          'aria-label': `Back to reference ${number}`
        },
        BACKLINK
      ]
    ]
  },

  parseMarkdown: (token, helpers) => {
    const node: JSONContent = {
      type: 'footnote',
      attrs: { label: token.label }
    }
    const content = helpers.parseInline(token.tokens ?? [])
    return content.length > 0 ? { ...node, content } : node
  },

  renderMarkdown: (node, helpers) =>
    [
      `[^${writeLabel(node.attrs?.label)}]:`,
      assertSingleLine(
        helpers.renderChildren(node.content ?? []),
        'footnote'
      )
    ]
      .filter(Boolean)
      .join(' ')
})
