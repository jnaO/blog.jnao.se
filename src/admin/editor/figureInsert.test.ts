import { Editor, type JSONContent } from '@tiptap/core'
import { NodeSelection } from '@tiptap/pm/state'
import { describe, expect, it } from 'vitest'
import { doc, paragraph, text } from '@/posts/testing'
import { editorExtensions } from './editorExtensions'
import {
  figureSlot,
  insertFigure,
  pastedFiles
} from './figureInsert'

const editorWith = (content: JSONContent) =>
  new Editor({
    element: null,
    extensions: editorExtensions,
    content
  })

const image = {
  src: '/images/a/b.jpg',
  width: 300,
  height: 200
}

const note: JSONContent = {
  type: 'footnotes',
  content: [
    {
      type: 'footnote',
      attrs: { label: '1', number: 1 },
      content: [text('N')]
    }
  ]
}

// doc(p('abcd'), p('ef')): p 0–6, p 6–10.
const two = () =>
  editorWith(
    doc(paragraph(text('abcd')), paragraph(text('ef')))
  )

describe('figureSlot', () => {
  it('is after the top-level block holding the position', () => {
    expect(figureSlot(two().state.doc, 3)).toEqual({
      from: 6,
      to: 6
    })
  })

  it('is before the block when the position is at its start', () => {
    expect(figureSlot(two().state.doc, 7)).toEqual({
      from: 6,
      to: 6
    })
  })

  it('replaces an empty top-level paragraph', () => {
    const editor = editorWith(
      doc(paragraph(text('ab')), { type: 'paragraph' })
    )
    expect(figureSlot(editor.state.doc, 5)).toEqual({
      from: 4,
      to: 6
    })
  })

  it('is after a whole list, never inside it', () => {
    const editor = editorWith(
      doc({
        type: 'bulletList',
        content: [
          {
            type: 'listItem',
            content: [paragraph(text('a'))]
          }
        ]
      })
    )
    const end = editor.state.doc.content.size
    expect(figureSlot(editor.state.doc, 3)).toEqual({
      from: end,
      to: end
    })
  })

  it('is before footnotes', () => {
    const editor = editorWith(
      doc(paragraph(text('ab')), note)
    )
    expect(figureSlot(editor.state.doc, 7)).toEqual({
      from: 4,
      to: 4
    })
  })

  it('is between blocks for a position between blocks', () => {
    expect(figureSlot(two().state.doc, 6)).toEqual({
      from: 6,
      to: 6
    })
  })
})

describe('insertFigure', () => {
  it('inserts the figure, selects it and returns the position after it', () => {
    const editor = two()
    const after = insertFigure(editor, 3, image)
    expect(editor.getJSON().content?.[1]).toEqual({
      type: 'figure',
      attrs: {
        src: image.src,
        alt: '',
        size: 'column',
        float: 'none',
        width: 300,
        height: 200
      }
    })
    const { selection } = editor.state
    expect(selection).toBeInstanceOf(NodeSelection)
    expect(selection.from).toBe(6)
    expect(after).toBe(6 + 2)
  })

  it('inserts several in order at the returned positions', () => {
    const editor = two()
    const after = insertFigure(editor, 3, image)
    insertFigure(editor, after, {
      ...image,
      src: '/second.jpg'
    })
    expect(
      editor
        .getJSON()
        .content?.map(
          (node) => node.attrs?.src ?? node.type
        )
    ).toEqual([
      'paragraph',
      image.src,
      '/second.jpg',
      'paragraph'
    ])
  })
})

describe('pastedFiles', () => {
  const file = { name: 'a.png' } as File
  const data = (types: string[]) => ({
    types,
    files: [file]
  })

  it('returns the files of a paste that carries only files', () => {
    expect(pastedFiles(data(['Files']))).toEqual([file])
  })

  it.each(['text/plain', 'text/html'])(
    'returns none when the paste also carries %s',
    (type) => {
      expect(pastedFiles(data(['Files', type]))).toEqual([])
    }
  )

  it('returns none without clipboard data', () => {
    expect(pastedFiles(null)).toEqual([])
  })
})
