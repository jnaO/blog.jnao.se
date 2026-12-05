import type { Editor } from '@tiptap/core'
import {
  NodeSelection,
  TextSelection
} from '@tiptap/pm/state'

// Textblocks whose type the block controls never change: the image or the note label would be lost.
export const FIXED_BLOCKS = ['figure', 'footnote']

// PullQuote content is text with marks.
const NOT_IN_PULL_QUOTE = new Set([
  'hardBreak',
  'footnoteReference'
])

export const insideBlock = (
  editor: Editor,
  names: readonly string[]
) => {
  const { $from, $to } = editor.state.selection
  return (
    names.includes($from.parent.type.name) ||
    names.includes($to.parent.type.name)
  )
}

// Moves the caret to an empty paragraph after the textblock of type `name` that holds it, inserting one unless it is already there.
export const exitBlock = (editor: Editor, name: string) => {
  const { $from } = editor.state.selection
  if ($from.parent.type.name !== name) return false
  const after = $from.after()
  const next = editor.state.doc.resolve(after).nodeAfter
  const chain = editor.chain()
  if (
    next?.type.name !== 'paragraph' ||
    next.content.size > 0
  ) {
    chain.insertContentAt(after, { type: 'paragraph' })
  }
  return chain
    .setTextSelection(after + 1)
    .scrollIntoView()
    .run()
}

// setNode would drop a hard break or footnote reference.
export const canPullQuote = (editor: Editor) => {
  if (insideBlock(editor, FIXED_BLOCKS)) return false
  const { from, to } = editor.state.selection
  let allowed = true
  editor.state.doc.nodesBetween(from, to, (node) => {
    if (!node.isTextblock) return allowed
    node.descendants((child) => {
      if (NOT_IN_PULL_QUOTE.has(child.type.name)) {
        allowed = false
      }
    })
    return false
  })
  return allowed && editor.can().setNode('pullQuote')
}

// Inserts a section break at the selection and puts the caret at the start of the textblock after it, adding a paragraph when none follows.
export const insertSectionBreak = (editor: Editor) =>
  editor
    .chain()
    .insertContent({ type: 'sectionBreak' })
    .command(({ tr }) => {
      const { selection } = tr
      const after =
        selection instanceof NodeSelection
          ? selection.to
          : selection.from
      const next = tr.doc.resolve(after).nodeAfter
      if (!next?.isTextblock) {
        tr.insert(
          after,
          tr.doc.type.schema.nodes.paragraph.create()
        )
      }
      tr.setSelection(
        TextSelection.create(tr.doc, after + 1)
      )
      return true
    })
    .scrollIntoView()
    .run()
