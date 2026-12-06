import { Editor, type JSONContent } from '@tiptap/core'
import { NodeSelection } from '@tiptap/pm/state'
import { describe, expect, it } from 'vitest'
import { parseMarkdown } from '@/posts/markdown'
import { doc, paragraph, text } from '@/posts/testing'
import { editorExtensions } from './editorExtensions'
import {
  figureSlot,
  insertFigure,
  insertVideo,
  pastedFiles,
  splitVideos
} from './figureInsert'
import { toMarkdown } from './toMarkdown'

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

describe('insertVideo', () => {
  const video = {
    src: 'https://media.jnao.se/videos/a/my-clip.mp4',
    poster: '/images/a/my-clip.jpg',
    width: 1920,
    height: 1080
  }

  it('inserts the video at the figure slot and returns the position after it', () => {
    const editor = two()
    const after = insertVideo(editor, 3, video)
    const node = editor.state.doc.child(1)
    expect(node.type.name).toBe('video')
    expect(after).toBe(6 + node.nodeSize)
    expect(editor.getJSON().content?.[1]).toEqual({
      type: 'video',
      attrs: expect.objectContaining({
        ...video,
        alt: '',
        size: 'column',
        float: 'none',
        start: 0
      })
    })
  })

  it("keeps the author's selection where it was, mapped past the video", () => {
    const editor = editorWith(
      doc(
        paragraph(text('abcd')),
        paragraph(text('ef')),
        paragraph(text('gh'))
      )
    )
    // The author has moved on to "gh" (p 10–14) while the clip published.
    editor.commands.setTextSelection({ from: 11, to: 13 })
    insertVideo(editor, 3, video)
    const { selection } = editor.state
    expect(selection).not.toBeInstanceOf(NodeSelection)
    expect(
      editor.state.doc.textBetween(
        selection.from,
        selection.to
      )
    ).toBe('gh')
  })

  it('leaves an empty paragraph that holds the caret in place, inserting before it', () => {
    const editor = editorWith(
      doc(paragraph(text('ab')), { type: 'paragraph' })
    )
    editor.commands.setTextSelection(5)
    insertVideo(editor, 5, video)
    expect(
      editor.state.doc.content.content.map(
        (node) => node.type.name
      )
    ).toEqual(['paragraph', 'video', 'paragraph'])
    const { $from } = editor.state.selection
    expect($from.parent.type.name).toBe('paragraph')
    expect($from.parent.content.size).toBe(0)
  })

  it('writes Markdown that parses back to the same video', () => {
    const editor = two()
    insertVideo(editor, 3, video)
    const markdown = toMarkdown(editor.getJSON())
    expect(markdown).toContain(
      ':::video\nhttps://media.jnao.se/videos/a/my-clip.mp4\n![](/images/a/my-clip.jpg)\n:::'
    )
    const {
      width: _w,
      height: _h,
      ...written
    } = (editor.getJSON().content?.[1].attrs ??
      {}) as Record<string, unknown>
    expect(parseMarkdown(markdown).content?.[1]).toEqual({
      type: 'video',
      attrs: expect.objectContaining(written)
    })
  })
})

describe('splitVideos', () => {
  const named = (name: string, type: string) =>
    ({ name, type }) as File

  it('splits video files from the rest, keeping their order', () => {
    const a = named('a.jpg', 'image/jpeg')
    const b = named('b.mov', 'video/quicktime')
    const c = named('c.txt', 'text/plain')
    const d = named('d.mp4', 'video/mp4')
    expect(splitVideos([a, b, c, d])).toEqual({
      videos: [b, d],
      others: [a, c]
    })
  })
})

describe('splitVideos without a MIME type', () => {
  const named = (name: string) =>
    ({ name, type: '' }) as File

  it.each([
    'a.mkv',
    'b.AVI',
    'c.mov',
    'd.mp4',
    'e.webm',
    'f.m4v'
  ])('reads %j as a video by its extension', (name) => {
    expect(splitVideos([named(name)]).videos).toHaveLength(
      1
    )
  })

  it.each(['a.jpg', 'noext', 'mkv'])(
    'leaves %j to the image queue',
    (name) => {
      expect(
        splitVideos([named(name)]).others
      ).toHaveLength(1)
    }
  )

  it('trusts a MIME type over the extension', () => {
    const file = {
      name: 'a.mp4',
      type: 'image/png'
    } as File
    expect(splitVideos([file]).others).toEqual([file])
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
