import type { Extensions } from '@tiptap/core'
import { Placeholder } from '@tiptap/extensions'
import { postExtensions } from '@/posts/extensions'

export const BODY_PLACEHOLDER = 'Start writing…'

// postExtensions plus editor-only behaviour; the schema is postExtensions' schema.
export const editorExtensions: Extensions = [
  ...postExtensions,
  Placeholder.configure({
    placeholder: ({ editor, node }) =>
      editor.isEmpty && node.type.name === 'paragraph'
        ? BODY_PLACEHOLDER
        : ''
  })
]
