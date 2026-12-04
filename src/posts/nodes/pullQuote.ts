import { type JSONContent, Node } from '@tiptap/core'
import {
  assertSingleLine,
  containerStart
} from './container'

const PULL_QUOTE_PATTERN =
  /^:::pullquote[ \t]*\n(?:([^\n]+)\n)?:::[ \t]*(?:\n|$)/

export const PullQuote = Node.create({
  name: 'pullQuote',
  group: 'block',
  content: 'text*',
  marks: 'bold italic link code',

  parseHTML() {
    return [
      { tag: 'aside.pull-quote', contentElement: 'p' }
    ]
  },

  renderHTML() {
    return ['aside', { class: 'pull-quote' }, ['p', 0]]
  },

  markdownTokenizer: {
    name: 'pullQuote',
    level: 'block',
    start: containerStart('pullquote'),
    tokenize: (src, _tokens, lexer) => {
      const match = PULL_QUOTE_PATTERN.exec(src)
      if (!match) return undefined
      const [raw, line] = match
      return {
        type: 'pullQuote',
        raw,
        tokens: line ? lexer.inlineTokens(line) : []
      }
    }
  },

  parseMarkdown: (token, helpers) => {
    const node: JSONContent = { type: 'pullQuote' }
    const content = helpers.parseInline(token.tokens ?? [])
    return content.length > 0 ? { ...node, content } : node
  },

  renderMarkdown: (node, helpers) =>
    [
      ':::pullquote',
      assertSingleLine(
        helpers.renderChildren(node.content ?? []),
        'pull quote'
      ),
      ':::'
    ]
      .filter(Boolean)
      .join('\n')
})
