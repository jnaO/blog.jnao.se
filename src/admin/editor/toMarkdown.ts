import type { JSONContent } from '@tiptap/core'
import { serializeMarkdown } from '@/posts/markdown'

const isEmptyParagraph = (node: JSONContent) =>
  node.type === 'paragraph' &&
  (node.content ?? []).length === 0

// The editor's body as the Markdown a post file stores. Empty top-level paragraphs are not written.
export const toMarkdown = (doc: JSONContent) =>
  serializeMarkdown({
    ...doc,
    content: (doc.content ?? []).filter(
      (node) => !isEmptyParagraph(node)
    )
  })
