import type { Editor } from '@tiptap/core'
import type { Node } from '@tiptap/pm/model'
import {
  type EditorState,
  NodeSelection,
  type Transaction
} from '@tiptap/pm/state'

// Node types with a caption that Backspace and Delete guard like a figure's, and that figureAt finds.
const CAPTIONED = new Set(['figure', 'video'])

// The figure or video that is node-selected or holds the caret.
export const figureAt = (
  state: EditorState
): { node: Node; pos: number } | undefined => {
  const { selection } = state
  if (
    selection instanceof NodeSelection &&
    CAPTIONED.has(selection.node.type.name)
  ) {
    return { node: selection.node, pos: selection.from }
  }
  const { $from } = selection
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth)
    if (CAPTIONED.has(node.type.name)) {
      return { node, pos: $from.before(depth) }
    }
  }
  return undefined
}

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

// Backspace: at the start of a caption, or of the textblock right after a figure or video, node-selects it.
export const figureBackspace = (editor: Editor) => {
  const { selection } = editor.state
  if (!selection.empty) return false
  const { $from } = selection
  if ($from.parentOffset !== 0 || $from.depth === 0) {
    return false
  }
  if (CAPTIONED.has($from.parent.type.name)) {
    return selectFigure(editor, $from.before())
  }
  const before = editor.state.doc.resolve($from.before())
  const previous = before.nodeBefore
  if (!previous || !CAPTIONED.has(previous.type.name)) {
    return false
  }
  const figure = before.pos - previous.nodeSize
  return isEmptyParagraph($from.parent)
    ? selectFigure(editor, figure, {
        from: $from.before(),
        to: $from.after()
      })
    : selectFigure(editor, figure)
}

// Delete: at the end of the textblock right before a figure or video, node-selects it; at the end of a caption, does nothing.
export const figureDelete = (editor: Editor) => {
  const { selection } = editor.state
  if (!selection.empty) return false
  const { $from } = selection
  if (
    $from.parentOffset !== $from.parent.content.size ||
    $from.depth === 0
  ) {
    return false
  }
  if (CAPTIONED.has($from.parent.type.name)) return true
  const after = $from.after()
  const next = editor.state.doc.resolve(after).nodeAfter
  if (!next || !CAPTIONED.has(next.type.name)) return false
  return isEmptyParagraph($from.parent)
    ? selectFigure(editor, after, {
        from: $from.before(),
        to: after
      })
    : selectFigure(editor, after)
}

// Sets attributes on figureAt's figure; a full figure is never floated.
export const setFigureAttrs = (
  editor: Editor,
  attrs: Record<string, unknown>
) => {
  const figure = figureAt(editor.state)
  if (!figure) return false
  const next = { ...figure.node.attrs, ...attrs }
  if (next.size === 'full') next.float = 'none'
  const selected =
    editor.state.selection instanceof NodeSelection
  return editor.commands.command(({ tr }) => {
    tr.setNodeMarkup(figure.pos, undefined, next)
    if (selected) {
      tr.setSelection(
        NodeSelection.create(tr.doc, figure.pos)
      )
    }
    return true
  })
}

export const removeFigure = (editor: Editor) => {
  const figure = figureAt(editor.state)
  if (!figure) return false
  return editor.commands.deleteRange({
    from: figure.pos,
    to: figure.pos + figure.node.nodeSize
  })
}

// Sets `poster` on every video whose src is `src` and whose poster differs; false when none does.
export const setVideoPoster = (
  editor: Editor,
  src: string,
  poster: string
) => {
  const targets: number[] = []
  editor.state.doc.descendants((node, pos) => {
    if (
      node.type.name === 'video' &&
      node.attrs.src === src &&
      node.attrs.poster !== poster
    )
      targets.push(pos)
    return node.isBlock && node.type.name !== 'video'
  })
  if (targets.length === 0) return false
  return editor.commands.command(({ tr }) => {
    for (const pos of targets)
      tr.setNodeAttribute(pos, 'poster', poster)
    return true
  })
}
