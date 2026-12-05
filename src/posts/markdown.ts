import type { JSONContent } from '@tiptap/core'
import { MarkdownManager } from '@tiptap/markdown'
import { Marked, type marked } from 'marked'
import { postExtensions } from './extensions'
import {
  assertFootnotes,
  numberFootnotes
} from './footnotes'
import { assertVideoIds } from './nodes/video'
import { assertSupported } from './supported'

// MarkdownManager registers tokenizers on the global marked singleton unless given its own instance. Its option is typed `typeof marked`, which a Marked instance lacks `getDefaults` for.
const markedInstance = new Marked()
const manager = new MarkdownManager({
  marked: markedInstance as unknown as typeof marked,
  extensions: postExtensions
})

// Throws UnsupportedMarkdownError for anything the post renderer cannot render faithfully. The result has every footnote numbered.
export const parseMarkdown = (markdown: string) => {
  const tokens = markedInstance.lexer(markdown)
  assertSupported(tokens)
  assertFootnotes(tokens)
  assertVideoIds(tokens)
  return numberFootnotes(manager.parse(markdown))
}

export const serializeMarkdown = (doc: JSONContent) =>
  manager.serialize(doc)
