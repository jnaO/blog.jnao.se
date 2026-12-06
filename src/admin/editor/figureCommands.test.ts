import {
  type AnyExtension,
  Editor,
  type JSONContent
} from '@tiptap/core'
import { GapCursor } from '@tiptap/pm/gapcursor'
import { NodeSelection } from '@tiptap/pm/state'
import { describe, expect, it } from 'vitest'
import { parseMarkdown } from '@/posts/markdown'
import { doc, paragraph, text } from '@/posts/testing'
import { editorExtensions } from './editorExtensions'
import {
  figureAt,
  figureBackspace,
  figureDelete,
  removeFigure,
  setFigureAttrs,
  setVideoPoster
} from './figureCommands'
import { toMarkdown } from './toMarkdown'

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

describe('figureAt', () => {
  it('finds the figure holding the caret', () => {
    const editor = sample()
    editor.commands.setTextSelection(6)
    expect(figureAt(editor.state)?.pos).toBe(4)
  })

  it('finds a selected figure', () => {
    const editor = sample()
    editor.commands.setNodeSelection(4)
    expect(figureAt(editor.state)?.node.attrs.src).toBe(
      '/a.jpg'
    )
  })

  it('is undefined elsewhere', () => {
    const editor = sample()
    editor.commands.setTextSelection(2)
    expect(figureAt(editor.state)).toBeUndefined()
  })
})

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
  it('updates the figure holding the caret', () => {
    const editor = sample()
    editor.commands.setTextSelection(6)
    setFigureAttrs(editor, { size: 'wide', float: 'left' })
    expect(
      editor.getJSON().content?.[1].attrs
    ).toMatchObject({
      size: 'wide',
      float: 'left',
      src: '/a.jpg'
    })
  })

  it('sets float to none for a full figure', () => {
    const editor = editorWith(
      doc(figure('Cap', { size: 'column', float: 'right' }))
    )
    editor.commands.setNodeSelection(0)
    setFigureAttrs(editor, { size: 'full' })
    expect(
      editor.getJSON().content?.[0].attrs
    ).toMatchObject({ size: 'full', float: 'none' })
  })

  it('keeps the node selection', () => {
    const editor = sample()
    editor.commands.setNodeSelection(4)
    setFigureAttrs(editor, { alt: 'New' })
    expect(selectedNode(editor)).toBe('figure@4')
  })
})

describe('removeFigure', () => {
  it('removes the figure holding the caret', () => {
    const editor = sample()
    editor.commands.setTextSelection(6)
    expect(removeFigure(editor)).toBe(true)
    expect(types(editor)).toEqual([
      'paragraph',
      'paragraph'
    ])
  })
})

describe('video captions', () => {
  const video = (caption?: string): JSONContent => ({
    type: 'video',
    attrs: {
      src: 'https://media.jnao.se/videos/p/a.mp4',
      poster: '/a.jpg'
    },
    ...(caption ? { content: [text(caption)] } : {})
  })
  // doc(p('ab'), video('Cap'), p('cd')): p 0–4, video 4–9, p 9–13.
  const withVideo = () =>
    editorWith(
      doc(
        paragraph(text('ab')),
        video('Cap'),
        paragraph(text('cd'))
      )
    )
  const keys = (editor: Editor) =>
    (
      (
        editorExtensions.find(
          (extension) => extension.name === 'captionKeys'
        ) as AnyExtension
      ).config.addKeyboardShortcuts as (
        this: unknown
      ) => Record<string, () => boolean>
    ).call({ editor })

  it('Backspace at the start of the caption selects the video', () => {
    const editor = withVideo()
    editor.commands.setTextSelection(5)
    expect(keys(editor).Backspace()).toBe(true)
    expect(selectedNode(editor)).toBe('video@4')
    expect(types(editor)).toEqual([
      'paragraph',
      'video',
      'paragraph'
    ])
  })

  it('Backspace at the start of the block after it selects the video', () => {
    const editor = withVideo()
    editor.commands.setTextSelection(10)
    expect(keys(editor).Backspace()).toBe(true)
    expect(selectedNode(editor)).toBe('video@4')
    expect(editor.getText()).toContain('cd')
  })

  it('Delete at the end of the block before it selects the video', () => {
    const editor = withVideo()
    editor.commands.setTextSelection(3)
    expect(keys(editor).Delete()).toBe(true)
    expect(selectedNode(editor)).toBe('video@4')
  })

  it.each([
    'Backspace',
    'Mod-Backspace',
    'Shift-Backspace',
    'Alt-Backspace',
    'Ctrl-h'
  ])(
    '%s at the start of the caption selects the video',
    (key) => {
      const editor = withVideo()
      editor.commands.setTextSelection(5)
      expect(keys(editor)[key]()).toBe(true)
      expect(selectedNode(editor)).toBe('video@4')
    }
  )

  it.each([
    'Delete',
    'Mod-Delete',
    'Alt-Delete',
    'Ctrl-d',
    'Alt-d',
    'Ctrl-Alt-Backspace'
  ])(
    '%s at the end of the block before the video selects it',
    (key) => {
      const editor = withVideo()
      editor.commands.setTextSelection(3)
      expect(keys(editor)[key]()).toBe(true)
      expect(selectedNode(editor)).toBe('video@4')
    }
  )

  it('Delete at the end of the caption changes nothing', () => {
    const editor = withVideo()
    editor.commands.setTextSelection(8)
    expect(keys(editor).Delete()).toBe(true)
    expect(editor.getJSON()).toEqual(withVideo().getJSON())
  })
})

describe('figure commands on a video', () => {
  const SRC = 'https://media.jnao.se/videos/p/a.mp4'
  // doc(p('ab'), video('Cap'), p('cd')): p 0–4, video 4–9, p 9–13.
  const withVideo = (attrs: Record<string, unknown> = {}) =>
    editorWith(
      doc(
        paragraph(text('ab')),
        {
          type: 'video',
          attrs: {
            src: SRC,
            poster: '/images/p/a.jpg',
            alt: 'Alt',
            ...attrs
          },
          content: [text('Cap')]
        },
        paragraph(text('cd'))
      )
    )
  const videoAttrs = (editor: Editor) =>
    editor.getJSON().content?.[1].attrs

  it('figureAt finds the video holding the caret', () => {
    const editor = withVideo()
    editor.commands.setTextSelection(6)
    expect(figureAt(editor.state)).toMatchObject({
      pos: 4,
      node: { type: { name: 'video' } }
    })
  })

  it('figureAt finds a selected video', () => {
    const editor = withVideo()
    editor.commands.setNodeSelection(4)
    expect(figureAt(editor.state)?.node.attrs.src).toBe(SRC)
  })

  it('sets size, float, alt and start on the video', () => {
    const editor = withVideo()
    editor.commands.setNodeSelection(4)
    setFigureAttrs(editor, {
      size: 'wide',
      float: 'right',
      alt: 'New',
      start: 58
    })
    expect(videoAttrs(editor)).toMatchObject({
      size: 'wide',
      float: 'right',
      alt: 'New',
      start: 58,
      src: SRC
    })
    expect(selectedNode(editor)).toBe('video@4')
  })

  it('sets float to none for a full video', () => {
    const editor = withVideo({ float: 'left' })
    editor.commands.setTextSelection(6)
    setFigureAttrs(editor, { size: 'full' })
    expect(videoAttrs(editor)).toMatchObject({
      size: 'full',
      float: 'none'
    })
  })

  it('removes the video', () => {
    const editor = withVideo()
    editor.commands.setNodeSelection(4)
    expect(removeFigure(editor)).toBe(true)
    expect(types(editor)).toEqual([
      'paragraph',
      'paragraph'
    ])
  })

  it('writes a start set through setFigureAttrs as start=<m:ss>, which reads back', () => {
    const editor = withVideo()
    editor.commands.setNodeSelection(4)
    setFigureAttrs(editor, { start: 61.5 })
    const markdown = toMarkdown(editor.getJSON())
    expect(markdown).toContain(':::video start=1:01.5\n')
    const video = parseMarkdown(markdown).content?.[1]
    expect(video?.attrs).toMatchObject({ start: 61.5 })
  })
})

describe('setVideoPoster', () => {
  const clip = (
    src: string,
    poster: string
  ): JSONContent => ({
    type: 'video',
    attrs: { src, poster, alt: 'Alt' },
    content: [text('Cap')]
  })
  const A = 'https://media.jnao.se/videos/p/a.mp4'
  const B = 'https://media.jnao.se/videos/p/b.mp4'

  it('sets the poster on every video with the src, and no other', () => {
    const editor = editorWith(
      doc(
        clip(A, '/images/other/a.jpg'),
        paragraph(text('x')),
        clip(B, '/images/p/b.jpg')
      )
    )
    expect(
      setVideoPoster(editor, A, '/images/p/a.jpg')
    ).toBe(true)
    const posters = editor
      .getJSON()
      .content?.map((node) => node.attrs?.poster)
    expect(posters).toEqual([
      '/images/p/a.jpg',
      undefined,
      '/images/p/b.jpg'
    ])
  })

  it('changes nothing when the poster is already the path', () => {
    const editor = editorWith(
      doc(clip(A, '/images/p/a.jpg'))
    )
    const before = editor.state.doc
    expect(
      setVideoPoster(editor, A, '/images/p/a.jpg')
    ).toBe(false)
    expect(editor.state.doc).toBe(before)
  })
})

describe('a gap cursor at the edge of the doc', () => {
  const rule = { type: 'sectionBreak' }
  const atGap = (editor: Editor, pos: number) =>
    editor.commands.command(({ tr }) => {
      tr.setSelection(new GapCursor(tr.doc.resolve(pos)))
      return true
    })

  it('Backspace at the start of the doc is left to the default keys', () => {
    const editor = editorWith(
      doc(rule, paragraph(text('a')))
    )
    atGap(editor, 0)
    expect(figureBackspace(editor)).toBe(false)
  })

  it('Delete at the end of the doc is left to the default keys', () => {
    const editor = editorWith(
      doc(paragraph(text('a')), rule)
    )
    atGap(editor, editor.state.doc.content.size)
    expect(figureDelete(editor)).toBe(false)
  })
})
