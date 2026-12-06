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

export type UploadedVideo = UploadedImage & {
  poster: string
}

// Inserts the block at figureSlot(pos), node-selects it, scrolls to it and returns the position after it.
const insertBlock = (
  editor: Editor,
  pos: number,
  block: Node
) => {
  const { from, to } = figureSlot(editor.state.doc, pos)
  editor.commands.command(({ tr }) => {
    tr.replaceWith(from, to, block)
    tr.setSelection(NodeSelection.create(tr.doc, from))
    tr.scrollIntoView()
    return true
  })
  return from + block.nodeSize
}

// Inserts a figure for an uploaded image with an empty alt; returns the position after it.
export const insertFigure = (
  editor: Editor,
  pos: number,
  image: UploadedImage
) =>
  insertBlock(
    editor,
    pos,
    editor.state.schema.nodes.figure.create({
      src: image.src,
      alt: '',
      width: image.width,
      height: image.height
    })
  )

// Inserts a video block for a published clip, with an empty alt, at figureSlot(pos) without replacing anything (before an empty paragraph there), leaving the selection and the scroll position alone; returns the position after it.
export const insertVideo = (
  editor: Editor,
  pos: number,
  video: UploadedVideo
) => {
  const block = editor.state.schema.nodes.video.create({
    src: video.src,
    poster: video.poster,
    alt: '',
    width: video.width,
    height: video.height
  })
  const { from } = figureSlot(editor.state.doc, pos)
  editor.commands.command(({ tr }) => {
    tr.insert(from, block)
    return true
  })
  return from + block.nodeSize
}

const VIDEO_EXTENSION =
  /\.(?:3gp|avi|flv|m2ts|m4v|mkv|mov|mp4|mpe?g|mts|ogv|webm|wmv)$/i

// A video by MIME type, or by extension when the browser gives no type.
const isVideo = (file: File) =>
  file.type
    ? file.type.startsWith('video/')
    : VIDEO_EXTENSION.test(file.name)

// Video files apart from every other file, each in its original order.
export const splitVideos = (files: readonly File[]) => ({
  videos: files.filter(isVideo),
  others: files.filter((file) => !isVideo(file))
})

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
