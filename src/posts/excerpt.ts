import type { JSONContent } from '@tiptap/core'

const plainText = (node: JSONContent): string =>
  node.type === 'text'
    ? (node.text ?? '')
    : node.type === 'hardBreak'
      ? ' '
      : (node.content ?? []).map(plainText).join('')

// Punctuation and spaces dropped before the ellipsis.
const TRAILING = /[\s,;:.\-–—]+$/u

// The first top-level paragraph as plain text, at most `max`
// characters plus an ellipsis, cut at a word boundary when one fits.
export const excerpt = (
  doc: JSONContent,
  max = 200
): string | undefined => {
  const paragraph = doc.content?.find(
    (node) => node.type === 'paragraph'
  )
  if (!paragraph) return undefined
  const text = plainText(paragraph)
    .replace(/\s+/g, ' ')
    .trim()
  if (!text) return undefined
  if (text.length <= max) return text
  const space = text.slice(0, max + 1).lastIndexOf(' ')
  const cut = text.slice(0, space > 0 ? space : max)
  return `${cut.replace(TRAILING, '')}…`
}
