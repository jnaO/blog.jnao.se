import { Editor, type JSONContent } from '@tiptap/core'
import { NodeSelection } from '@tiptap/pm/state'
import { describe, expect, it } from 'vitest'
import { doc, paragraph, text } from '@/posts/testing'
import { editorExtensions } from './editorExtensions'
import {
  figureBackspace,
  figureDelete,
  removeFigure,
  setFigureAttrs
} from './figureCommands'

const editorWith = (content: JSONContent) =>
  new Editor({
    element: null,
    extensions: editorExtensions,
    content
  })

const figure = (
  caption?: string,
  attrs: Record<string, unknown> = {}
): JSONContent => ({
  type: 'figure',
  attrs: { src: '/a.jpg', alt: 'Alt', ...attrs },
  ...(caption ? { content: [text(caption)] } : {})
})

// doc(p('ab'), figure('Cap'), p('cd')): p 0–4, figure 4–9, p 9–13.
const sample = () =>
  editorWith(
    doc(
      paragraph(text('ab')),
      figure('Cap'),
      paragraph(text('cd'))
    )
  )

const selectedNode = (editor: Editor) => {
  const { selection } = editor.state
  return selection instanceof NodeSelection
    ? `${selection.node.type.name}@${selection.from}`
    : undefined
}

const types = (editor: Editor) =>
  editor.state.doc.content.content.map(
    (node) => node.type.name
  )

describe('figureBackspace', () => {
  it('selects the figure from the start of its caption', () => {
    const editor = sample()
    editor.commands.setTextSelection(5)
    expect(figureBackspace(editor)).toBe(true)
    expect(selectedNode(editor)).toBe('figure@4')
    expect(editor.getText()).toContain('Cap')
  })

  it('selects the figure from the start of the block after it', () => {
    const editor = sample()
    editor.commands.setTextSelection(10)
    expect(figureBackspace(editor)).toBe(true)
    expect(selectedNode(editor)).toBe('figure@4')
    expect(types(editor)).toEqual([
      'paragraph',
      'figure',
      'paragraph'
    ])
  })

  it('removes an empty paragraph after the figure and selects it', () => {
    const editor = editorWith(
      doc(figure('Cap'), { type: 'paragraph' })
    )
    editor.commands.setTextSelection(6)
    expect(figureBackspace(editor)).toBe(true)
    expect(types(editor)).toEqual(['figure'])
    expect(selectedNode(editor)).toBe('figure@0')
  })

  it('leaves other positions to the default keys', () => {
    const editor = sample()
    editor.commands.setTextSelection(7)
    expect(figureBackspace(editor)).toBe(false)
    editor.commands.setTextSelection(11)
    expect(figureBackspace(editor)).toBe(false)
  })
})

describe('figureDelete', () => {
  it('selects the figure from the end of the block before it', () => {
    const editor = sample()
    editor.commands.setTextSelection(3)
    expect(figureDelete(editor)).toBe(true)
    expect(selectedNode(editor)).toBe('figure@4')
  })

  it('removes an empty paragraph before the figure and selects it', () => {
    const editor = editorWith(
      doc({ type: 'paragraph' }, figure('Cap'))
    )
    editor.commands.setTextSelection(1)
    expect(figureDelete(editor)).toBe(true)
    expect(types(editor)).toEqual(['figure'])
    expect(selectedNode(editor)).toBe('figure@0')
  })

  it('does nothing at the end of a caption', () => {
    const editor = sample()
    editor.commands.setTextSelection(8)
    expect(figureDelete(editor)).toBe(true)
    expect(editor.getJSON()).toEqual(sample().getJSON())
  })

  it('leaves other positions to the default keys', () => {
    const editor = sample()
    editor.commands.setTextSelection(2)
    expect(figureDelete(editor)).toBe(false)
  })
})

describe('setFigureAttrs', () => {
  it('updates the figure at pos and node-selects it', () => {
    const editor = sample()
    editor.commands.setTextSelection(1)
    expect(
      setFigureAttrs(editor, 4, {
        size: 'wide',
        float: 'left'
      })
    ).toBe(true)
    expect(
      editor.getJSON().content?.[1].attrs
    ).toMatchObject({
      size: 'wide',
      float: 'left',
      src: '/a.jpg'
    })
    expect(selectedNode(editor)).toBe('figure@4')
  })

  it('sets float to none for a full figure', () => {
    const editor = editorWith(
      doc(figure('Cap', { size: 'column', float: 'right' }))
    )
    setFigureAttrs(editor, 0, { size: 'full' })
    expect(
      editor.getJSON().content?.[0].attrs
    ).toMatchObject({ size: 'full', float: 'none' })
  })

  it('does nothing where there is no figure', () => {
    const editor = sample()
    expect(setFigureAttrs(editor, 0, { alt: 'x' })).toBe(
      false
    )
    expect(editor.getJSON().content?.[1].attrs?.alt).toBe(
      'Alt'
    )
  })
})

describe('removeFigure', () => {
  it('removes the figure at pos', () => {
    const editor = sample()
    editor.commands.setTextSelection(1)
    expect(removeFigure(editor, 4)).toBe(true)
    expect(types(editor)).toEqual([
      'paragraph',
      'paragraph'
    ])
  })

  it('does nothing where there is no figure', () => {
    const editor = sample()
    expect(removeFigure(editor, 0)).toBe(false)
    expect(types(editor)).toEqual([
      'paragraph',
      'figure',
      'paragraph'
    ])
  })
})
