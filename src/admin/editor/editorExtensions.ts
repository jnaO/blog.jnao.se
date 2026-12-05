import type { AnyExtension, Extensions } from '@tiptap/core'
import { Placeholder } from '@tiptap/extensions'
import { postExtensions } from '@/posts/extensions'
import { PullQuote } from '@/posts/nodes/pullQuote'
import { exitBlock } from './blockCommands'

export const BODY_PLACEHOLDER = 'Start writing…'

const EditorPullQuote = PullQuote.extend({
  addKeyboardShortcuts() {
    return {
      Enter: () => exitBlock(this.editor, 'pullQuote')
    }
  }
})

const EDITOR_NODES: Record<string, AnyExtension> = {
  pullQuote: EditorPullQuote
}

// postExtensions with editor-only node behaviour swapped in by name, plus editor-only extensions; the schema is postExtensions' schema.
export const editorExtensions: Extensions = [
  ...postExtensions.map(
    (extension) => EDITOR_NODES[extension.name] ?? extension
  ),
  Placeholder.configure({
    placeholder: ({ editor, node }) =>
      editor.isEmpty && node.type.name === 'paragraph'
        ? BODY_PLACEHOLDER
        : ''
  })
]
