import type { Editor } from '@tiptap/core'
import type { Node } from '@tiptap/pm/model'
import {
  NodeSelection,
  type Transaction
} from '@tiptap/pm/state'

const FIGURE = 'figure'

const isEmptyParagraph = (node: Node) =>
  node.type.name === 'paragraph' && node.content.size === 0

// Deletes the empty paragraph at [from, to) when given, then node-selects the figure at `figure` (a position before that deletion).
const selectFigure = (
  editor: Editor,
  figure: number,
  emptyParagraph?: { from: number; to: number }
) =>
  editor.commands.command(({ tr }: { tr: Transaction }) => {
    let pos = figure
    if (emptyParagraph) {
      tr.delete(emptyParagraph.from, emptyParagraph.to)
      pos = tr.mapping.map(figure)
    }
    tr.setSelection(NodeSelection.create(tr.doc, pos))
    return true
  })

// Backspace: at the start of a caption, or of the textblock right after a figure, node-selects the figure.
export const figureBackspace = (editor: Editor) => {
  const { selection } = editor.state
  if (!selection.empty) return false
  const { $from } = selection
  if ($from.parentOffset !== 0) return false
  if ($from.parent.type.name === FIGURE) {
    return selectFigure(editor, $from.before())
  }
  const before = editor.state.doc.resolve($from.before())
  const previous = before.nodeBefore
  if (previous?.type.name !== FIGURE) return false
  const figure = before.pos - previous.nodeSize
  return isEmptyParagraph($from.parent)
    ? selectFigure(editor, figure, {
        from: $from.before(),
        to: $from.after()
      })
    : selectFigure(editor, figure)
}

// Delete: at the end of the textblock right before a figure, node-selects the figure; at the end of a caption, does nothing.
export const figureDelete = (editor: Editor) => {
  const { selection } = editor.state
  if (!selection.empty) return false
  const { $from } = selection
  if ($from.parentOffset !== $from.parent.content.size) {
    return false
  }
  if ($from.parent.type.name === FIGURE) return true
  const after = $from.after()
  const next = editor.state.doc.resolve(after).nodeAfter
  if (next?.type.name !== FIGURE) return false
  return isEmptyParagraph($from.parent)
    ? selectFigure(editor, after, {
        from: $from.before(),
        to: after
      })
    : selectFigure(editor, after)
}

const figureNodeAt = (editor: Editor, pos: number) => {
  const node = editor.state.doc.nodeAt(pos)
  return node?.type.name === FIGURE ? node : undefined
}

// Sets attributes on the figure at `pos` and node-selects it; a full figure is never floated.
export const setFigureAttrs = (
  editor: Editor,
  pos: number,
  attrs: Record<string, unknown>
) => {
  const node = figureNodeAt(editor, pos)
  if (!node) return false
  const next = { ...node.attrs, ...attrs }
  if (next.size === 'full') next.float = 'none'
  return editor.commands.command(({ tr }) => {
    tr.setNodeMarkup(pos, undefined, next)
    tr.setSelection(NodeSelection.create(tr.doc, pos))
    return true
  })
}

export const removeFigure = (
  editor: Editor,
  pos: number
) => {
  const node = figureNodeAt(editor, pos)
  if (!node) return false
  return editor.commands.deleteRange({
    from: pos,
    to: pos + node.nodeSize
  })
}
