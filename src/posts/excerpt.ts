import type { JSONContent } from '@tiptap/core'

const plainText = (node: JSONContent): string =>
  node.type === 'text'
    ? (node.text ?? '')
    : node.type === 'hardBreak'
      ? ' '
      : (node.content ?? []).map(plainText).join('')

// Punctuation and spaces dropped before the ellipsis.
const TRAILING = /[\s,;:.\-–—]+$/u

// The first top-level paragraph with text, as plain text: at most `max`
// code points plus an ellipsis, cut at a word boundary when that keeps
// more than half of `max`.
export const excerpt = (
  doc: JSONContent,
  max = 200
): string | undefined => {
  const text = (doc.content ?? [])
    .filter((node) => node.type === 'paragraph')
    .map((node) =>
      plainText(node).replace(/\s+/g, ' ').trim()
    )
    .find(Boolean)
  if (!text) return undefined
  const points = Array.from(text)
  if (points.length <= max) return text
  const head = points.slice(0, max + 1).join('')
  const space = head.lastIndexOf(' ')
  const hard = points.slice(0, max).join('')
  const soft =
    space > hard.length / 2 ? head.slice(0, space) : hard
  const cut = soft.replace(TRAILING, '') || hard
  return `${cut}…`
}
