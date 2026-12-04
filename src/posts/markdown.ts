import type { JSONContent } from '@tiptap/core'
import { MarkdownManager } from '@tiptap/markdown'
import { Marked, type marked } from 'marked'
import { postExtensions } from './extensions'
import { assertSupported } from './supported'

// MarkdownManager registers tokenizers on the global marked singleton unless given its own instance. Its option is typed `typeof marked`, which a Marked instance lacks `getDefaults` for.
const markedInstance = new Marked()
const manager = new MarkdownManager({
  marked: markedInstance as unknown as typeof marked,
  extensions: postExtensions
})

// Throws UnsupportedMarkdownError for anything the post renderer cannot render faithfully.
export const parseMarkdown = (markdown: string) => {
  assertSupported(markedInstance.lexer(markdown))
  return manager.parse(markdown)
}

export const serializeMarkdown = (doc: JSONContent) =>
  manager.serialize(doc)
