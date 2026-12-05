import type { JSONContent } from '@tiptap/core'
import type { Token } from 'marked'
import {
  children,
  snippet,
  UnsupportedMarkdownError
} from './supported'

const NO_REFERENCES_IN: Record<string, string> = {
  figure: 'a figure caption',
  video: 'a video caption',
  pullQuote: 'a pull quote',
  footnote: 'a footnote',
  link: 'a link'
}

const fail = (message: string): never => {
  throw new UnsupportedMarkdownError(message)
}

const name = (label: string) => `footnote [^${label}]`

// Footnote labels match without regard to case, as in GFM.
export const fold = (label: string) => label.toLowerCase()

const isLayout = (token: Token) =>
  token.type === 'space' || token.type === 'def'

const checkPlacement = (tokens: Token[]) => {
  const last = tokens.findLastIndex(
    (token) => !isLayout(token)
  )
  tokens.forEach((token, index) => {
    if (token.type === 'footnotes' && index !== last) {
      const after = tokens
        .slice(index + 1)
        .find((next) => !isLayout(next))
      fail(
        `footnotes must be the last block in the post: "${snippet(after?.raw)}"`
      )
    }
  })
  const nested = (token: Token) => {
    for (const child of children(token)) {
      if (child.type === 'footnotes') {
        fail(
          `footnotes must be the last block in the post: "${snippet(child.raw)}"`
        )
      }
      nested(child)
    }
  }
  for (const token of tokens) {
    if (token.type !== 'footnotes') nested(token)
  }
}

// Throws UnsupportedMarkdownError for footnotes that cannot be numbered and linked one to one.
export const assertFootnotes = (tokens: Token[]) => {
  checkPlacement(tokens)
  const referenced = new Set<string>()
  const defined = new Set<string>()
  const walk = (token: Token, container?: string) => {
    if (token.type === 'footnoteReference') {
      const label: string = token.label
      if (container) {
        fail(
          `${name(label)} cannot be in ${NO_REFERENCES_IN[container]}`
        )
      }
      if (referenced.has(fold(label))) {
        fail(`${name(label)} is referenced more than once`)
      }
      referenced.add(fold(label))
    }
    if (token.type === 'footnote') {
      const label: string = token.label
      if (defined.has(fold(label))) {
        fail(`${name(label)} is defined twice`)
      }
      defined.add(fold(label))
      if (String(token.text ?? '').trim() === '') {
        fail(`${name(label)} is empty`)
      }
      const [, second] = token.raw.trimEnd().split('\n')
      if (second !== undefined) {
        fail(
          `${name(label)} must be on one line: "${snippet(second)}"`
        )
      }
    }
    const inside =
      container ??
      (token.type in NO_REFERENCES_IN
        ? token.type
        : undefined)
    for (const child of children(token)) walk(child, inside)
  }
  for (const token of tokens) walk(token)
  for (const label of referenced) {
    if (!defined.has(label)) {
      fail(`${name(label)} has no definition`)
    }
  }
  for (const label of defined) {
    if (!referenced.has(label)) {
      fail(`${name(label)} is never referenced`)
    }
  }
}

const referenceOrder = (
  node: JSONContent,
  labels: string[] = []
) => {
  if (node.type === 'footnoteReference') {
    labels.push(fold(node.attrs?.label))
  }
  for (const child of node.content ?? []) {
    referenceOrder(child, labels)
  }
  return labels
}

// Numbers references and notes from 1 in order of first reference, and sorts the notes into that order.
export const numberFootnotes = (
  doc: JSONContent
): JSONContent => {
  const numbers = new Map<string, number>()
  for (const label of referenceOrder(doc)) {
    if (!numbers.has(label)) {
      numbers.set(label, numbers.size + 1)
    }
  }
  const number = (node: JSONContent): JSONContent => ({
    ...node,
    attrs: {
      ...node.attrs,
      number: numbers.get(fold(node.attrs?.label)) ?? null
    }
  })
  const visit = (node: JSONContent): JSONContent => {
    if (node.type === 'footnoteReference')
      return number(node)
    if (node.type === 'footnotes') {
      return {
        ...node,
        content: (node.content ?? [])
          .map(number)
          .sort(
            (a, b) =>
              (a.attrs?.number ?? Infinity) -
              (b.attrs?.number ?? Infinity)
          )
      }
    }
    return node.content
      ? { ...node, content: node.content.map(visit) }
      : node
  }
  return visit(doc)
}
