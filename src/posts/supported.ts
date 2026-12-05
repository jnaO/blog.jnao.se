import type { Token } from 'marked'

export class UnsupportedMarkdownError extends Error {
  name = 'UnsupportedMarkdownError'
}

// Token types with a parse handler in postExtensions. `def` is a link reference definition.
const SUPPORTED = new Set([
  'space',
  'paragraph',
  'heading',
  'blockquote',
  'list',
  'list_item',
  'hr',
  'figure',
  'video',
  'pullQuote',
  'footnotes',
  'footnote',
  'footnoteReference',
  'def',
  'text',
  'escape',
  'strong',
  'em',
  'link',
  'br',
  'codespan'
])

const DESCRIPTIONS: Record<string, string> = {
  code: 'code blocks are not supported',
  del: 'strikethrough is not supported',
  table: 'tables are not supported',
  html: 'raw HTML is not supported',
  image: 'images must be inside :::figure'
}

const CONTAINER_LINE = /^ {0,3}(:::.*)$/m

export const snippet = (raw: string | undefined) => {
  const line = (raw ?? '').trim().split('\n')[0]
  return line.length > 60 ? `${line.slice(0, 57)}...` : line
}

const fail = (problem: string, token: Token): never => {
  throw new UnsupportedMarkdownError(
    `${problem}: "${snippet(token.raw)}"`
  )
}

const check = (token: Token, parent?: Token) => {
  if (!SUPPORTED.has(token.type)) {
    fail(
      DESCRIPTIONS[token.type] ??
        `unsupported Markdown (${token.type})`,
      token
    )
  }
  if (
    token.type === 'heading' &&
    token.depth !== 2 &&
    token.depth !== 3
  ) {
    fail(
      `heading level ${token.depth} is not supported (use ## or ###)`,
      token
    )
  }
  if (token.type === 'list_item' && token.task) {
    fail('task lists are not supported', token)
  }
  if (
    token.type === 'paragraph' ||
    (token.type === 'text' && parent?.type === 'list_item')
  ) {
    // A `:::` line left in a paragraph is a container that did not match its strict form.
    const container = CONTAINER_LINE.exec(token.raw)
    if (container) {
      throw new UnsupportedMarkdownError(
        `malformed or unknown block: "${snippet(container[1])}"`
      )
    }
  }
}

export const children = (token: Token): Token[] => [
  ...('tokens' in token && Array.isArray(token.tokens)
    ? token.tokens
    : []),
  ...('items' in token && Array.isArray(token.items)
    ? token.items
    : [])
]

// Throws UnsupportedMarkdownError on the first token the post renderer cannot render faithfully.
export const assertSupported = (
  tokens: Token[],
  parent?: Token
) => {
  for (const token of tokens) {
    check(token, parent)
    assertSupported(children(token), token)
  }
}
