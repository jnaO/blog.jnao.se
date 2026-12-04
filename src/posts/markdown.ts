import type { JSONContent } from '@tiptap/core'
import { MarkdownManager } from '@tiptap/markdown'
import { Marked, type marked } from 'marked'
import { postExtensions } from './extensions'

// MarkdownManager registers tokenizers on the global marked singleton unless given its own instance. Its option is typed `typeof marked`, which a Marked instance lacks `getDefaults` for.
const manager = new MarkdownManager({
  marked: new Marked() as unknown as typeof marked,
  extensions: postExtensions
})

export const parseMarkdown = (markdown: string) =>
  manager.parse(markdown)

export const serializeMarkdown = (doc: JSONContent) =>
  manager.serialize(doc)
