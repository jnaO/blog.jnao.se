import type { Editor } from '@tiptap/core'
import type { Node } from '@tiptap/pm/model'
import { NodeSelection } from '@tiptap/pm/state'

export type UploadedImage = {
  src: string
  width: number
  height: number
}

// Where a figure for `pos` goes: between top-level blocks, before footnotes, or in place of an empty top-level paragraph.
export const figureSlot = (doc: Node, pos: number) => {
  const $pos = doc.resolve(pos)
  if ($pos.depth === 0) return { from: pos, to: pos }
  const block = $pos.node(1)
  const before = $pos.before(1)
  const after = $pos.after(1)
  if (
    block.type.name === 'paragraph' &&
    block.content.size === 0
  ) {
    return { from: before, to: after }
  }
  if (
    block.type.name === 'footnotes' ||
    pos === $pos.start(1)
  ) {
    return { from: before, to: before }
  }
  return { from: after, to: after }
}

// Inserts a figure for an uploaded image at figureSlot(pos), node-selects it and returns the position after it.
export const insertFigure = (
  editor: Editor,
  pos: number,
  image: UploadedImage
) => {
  const { schema } = editor.state
  const { from, to } = figureSlot(editor.state.doc, pos)
  const figure = schema.nodes.figure.create({
    src: image.src,
    alt: '',
    width: image.width,
    height: image.height
  })
  editor.commands.command(({ tr }) => {
    tr.replaceWith(from, to, figure)
    tr.setSelection(NodeSelection.create(tr.doc, from))
    tr.scrollIntoView()
    return true
  })
  return from + figure.nodeSize
}

const TEXT_TYPES = ['text/plain', 'text/html']

// The files of a paste, or none when it also carries text or HTML (a copy from a web page or a document puts both on the clipboard).
export const pastedFiles = (
  data:
    | (Pick<DataTransfer, 'types'> & {
        files: ArrayLike<File>
      })
    | null
) =>
  !data ||
  data.types.some((type) => TEXT_TYPES.includes(type))
    ? []
    : Array.from(data.files)
