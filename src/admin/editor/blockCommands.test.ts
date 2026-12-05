import {
  type AnyExtension,
  Editor,
  type JSONContent
} from '@tiptap/core'
import { describe, expect, it } from 'vitest'
import { doc, paragraph, text } from '@/posts/testing'
import {
  canPullQuote,
  exitBlock,
  FIXED_BLOCKS,
  insertSectionBreak,
  insideBlock
} from './blockCommands'
import { editorExtensions } from './editorExtensions'

const editorWith = (content: JSONContent) =>
  new Editor({
    element: null,
    extensions: editorExtensions,
    content
  })

const pullQuote = (value: string): JSONContent => ({
  type: 'pullQuote',
  content: [text(value)]
})

describe('exitBlock', () => {
  it('ends a pull quote with a new paragraph after it, wherever the caret is', () => {
    const editor = editorWith(
      doc(pullQuote('Quoted'), paragraph(text('Next')))
    )
    editor.commands.setTextSelection(3)
    expect(exitBlock(editor, 'pullQuote')).toBe(true)
    expect(editor.getJSON().content).toEqual([
      pullQuote('Quoted'),
      { type: 'paragraph' },
      paragraph(text('Next'))
    ])
    expect(
      editor.state.selection.$from.parent.type.name
    ).toBe('paragraph')
    expect(editor.state.selection.from).toBe(
      editor.state.doc.child(0).nodeSize + 1
    )
  })

  it('moves into an empty paragraph that already follows', () => {
    const editor = editorWith(
      doc(pullQuote('Quoted'), { type: 'paragraph' })
    )
    editor.commands.setTextSelection(7)
    expect(exitBlock(editor, 'pullQuote')).toBe(true)
    expect(editor.getJSON().content).toHaveLength(2)
    expect(editor.state.selection.from).toBe(
      editor.state.doc.child(0).nodeSize + 1
    )
  })

  it('does nothing outside that block type', () => {
    const editor = editorWith(doc(paragraph(text('Para'))))
    editor.commands.setTextSelection(2)
    expect(exitBlock(editor, 'pullQuote')).toBe(false)
    expect(editor.getJSON().content).toHaveLength(1)
  })
})

describe('canPullQuote', () => {
  it('allows plain text with marks', () => {
    const editor = editorWith(
      doc(
        paragraph(
          text('Plain '),
          text('bold', [{ type: 'bold' }])
        )
      )
    )
    editor.commands.setTextSelection(2)
    expect(canPullQuote(editor)).toBe(true)
  })

  it.each([
    ['a hard break', { type: 'hardBreak' }],
    [
      'a footnote reference',
      {
        type: 'footnoteReference',
        attrs: { label: '1', number: 1 }
      }
    ]
  ])('refuses a block holding %s', (_name, inline) => {
    const editor = editorWith(
      doc(paragraph(text('a'), inline, text('b')))
    )
    editor.commands.setTextSelection(1)
    expect(canPullQuote(editor)).toBe(false)
  })

  it('refuses a list item paragraph', () => {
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
    editor.commands.setTextSelection(3)
    expect(canPullQuote(editor)).toBe(false)
  })

  it('refuses a figure caption', () => {
    const editor = editorWith(
      doc({
        type: 'figure',
        attrs: { src: '/a.jpg' },
        content: [text('Caption')]
      })
    )
    editor.commands.setTextSelection(2)
    expect(canPullQuote(editor)).toBe(false)
  })
})

const videoNode: JSONContent = {
  type: 'video',
  attrs: {
    src: 'https://media.jnao.se/videos/p/punka.mp4',
    poster: '/images/p/punka.jpg'
  },
  content: [text('Caption')]
}

describe('a video caption', () => {
  it('refuses a pull quote', () => {
    const editor = editorWith(doc(videoNode))
    editor.commands.setTextSelection(2)
    expect(canPullQuote(editor)).toBe(false)
  })

  it('is a fixed block', () => {
    expect(FIXED_BLOCKS).toContain('video')
  })

  it('takes Enter as an exit to a new paragraph, not a split', () => {
    const editor = editorWith(doc(videoNode))
    editor.commands.setTextSelection(4)
    const extension = editorExtensions.find(
      (candidate) => candidate.name === 'video'
    ) as AnyExtension
    const shortcuts = (
      extension.config.addKeyboardShortcuts as (
        this: unknown
      ) => Record<string, () => boolean>
    ).call({ editor })
    expect(shortcuts.Enter()).toBe(true)
    expect(
      editor.getJSON().content?.map((node) => node.type)
    ).toEqual(['video', 'paragraph'])
    expect(
      editor.state.selection.$from.parent.type.name
    ).toBe('paragraph')
  })
})

describe('insideBlock', () => {
  it('names the textblock holding the selection', () => {
    const editor = editorWith(doc(pullQuote('Quoted')))
    editor.commands.setTextSelection(2)
    expect(
      insideBlock(editor, ['figure', 'pullQuote'])
    ).toBe(true)
    expect(insideBlock(editor, ['figure'])).toBe(false)
  })
})

describe('insertSectionBreak', () => {
  it('puts the caret in a paragraph after the break', () => {
    const editor = editorWith(doc(paragraph(text('ab'))))
    editor.commands.setTextSelection(3)
    expect(insertSectionBreak(editor)).toBe(true)
    editor.commands.insertContent(text('Next'))
    expect(editor.getJSON().content).toEqual([
      paragraph(text('ab')),
      { type: 'sectionBreak' },
      paragraph(text('Next'))
    ])
  })

  it('reuses the paragraph that follows', () => {
    const editor = editorWith(
      doc(paragraph(text('ab')), paragraph(text('cd')))
    )
    editor.commands.setTextSelection(3)
    insertSectionBreak(editor)
    editor.commands.insertContent(text('X'))
    expect(editor.getJSON().content).toEqual([
      paragraph(text('ab')),
      { type: 'sectionBreak' },
      paragraph(text('Xcd'))
    ])
  })
})
