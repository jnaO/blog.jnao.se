import type { JSONContent } from '@tiptap/core'
import { fold } from '@/posts/footnotes'
import { serializeMarkdown } from '@/posts/markdown'

const isEmptyParagraph = (node: JSONContent) =>
  node.type === 'paragraph' &&
  (node.content ?? []).length === 0

const referenceLabels = (
  node: JSONContent,
  labels = new Set<string>()
) => {
  if (
    node.type === 'footnoteReference' &&
    typeof node.attrs?.label === 'string'
  ) {
    labels.add(fold(node.attrs.label))
  }
  for (const child of node.content ?? []) {
    referenceLabels(child, labels)
  }
  return labels
}

// The footnotes block without notes that no reference points to; undefined when none is left.
const referencedNotes = (
  block: JSONContent,
  labels: Set<string>
) => {
  const content = (block.content ?? []).filter(
    (note) =>
      typeof note.attrs?.label === 'string' &&
      labels.has(fold(note.attrs.label))
  )
  return content.length > 0
    ? { ...block, content }
    : undefined
}

// The editor's body as the Markdown a post file stores. Empty top-level paragraphs and notes with no reference are not written.
export const toMarkdown = (doc: JSONContent) => {
  const labels = referenceLabels(doc)
  return serializeMarkdown({
    ...doc,
    content: (doc.content ?? []).flatMap((node) => {
      if (isEmptyParagraph(node)) return []
      if (node.type !== 'footnotes') return [node]
      const kept = referencedNotes(node, labels)
      return kept ? [kept] : []
    })
  })
}
