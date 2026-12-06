import { Editor, type JSONContent } from '@tiptap/core'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { attributes, doc, text } from '@/posts/testing'
import { editorExtensions } from './editorExtensions'
import {
  canSetPoster,
  FigureGroup,
  selectedFigure
} from './FigureTools'

const render = (node: JSONContent) => {
  const editor = new Editor({
    element: null,
    extensions: editorExtensions,
    content: doc(node)
  })
  editor.commands.setNodeSelection(0)
  const figure = selectedFigure(editor.state)
  if (!figure) throw new Error('No figure selected')
  return renderToStaticMarkup(
    createElement(FigureGroup, { editor, figure })
  )
}

const video = (attrs: Record<string, unknown> = {}) =>
  render({
    type: 'video',
    attrs: {
      src: 'https://media.jnao.se/videos/p/a.mp4',
      poster: '/images/p/a.jpg',
      alt: 'Alt',
      ...attrs
    },
    content: [text('Cap')]
  })

const startField = (html: string) =>
  attributes(
    /<input[^>]*aria-label="Start time"[^>]*>/.exec(
      html
    )?.[0] ?? '<none>',
    'input'
  )

describe('selectedFigure', () => {
  it('is null without a figure or video', () => {
    const editor = new Editor({
      element: null,
      extensions: editorExtensions,
      content: doc({
        type: 'paragraph',
        content: [text('a')]
      })
    })
    expect(selectedFigure(editor.state)).toBeNull()
  })
})

describe('FigureGroup', () => {
  it('names a figure group "Figure" and has no Start field', () => {
    const html = render({
      type: 'figure',
      attrs: { src: '/a.jpg', alt: 'Alt' }
    })
    expect(html).toContain('>Figure</legend>')
    expect(html).not.toContain('Start time')
  })

  it('names a video group "Video", with the figure controls', () => {
    const html = video()
    expect(html).toContain('>Video</legend>')
    for (const label of [
      'Column',
      'Wide',
      'Full',
      'Float left',
      'Remove'
    ])
      expect(html).toContain(`>${label}</button>`)
    expect(html).toContain('aria-label="Alt text"')
  })

  it('shows a video start as m:ss', () => {
    expect(startField(video({ start: 58 }))).toMatchObject({
      value: '0:58',
      placeholder: '0:00'
    })
  })

  it('shows an empty Start field at 0', () => {
    const field = startField(video())
    expect(field.value).toBe('')
    expect(field).not.toHaveProperty('aria-invalid')
  })

  it('gives a video a Poster time field and a Set poster button, disabled while empty', () => {
    const html = video()
    expect(html).toContain('aria-label="Poster time"')
    expect(
      /<button[^>]*>Set poster<\/button>/.exec(html)?.[0]
    ).toContain('disabled=""')
  })

  it('gives a figure no poster controls', () => {
    const html = render({
      type: 'figure',
      attrs: { src: '/a.jpg', alt: 'Alt' }
    })
    expect(html).not.toContain('Set poster')
  })
})

describe('canSetPoster', () => {
  it.each([
    ['0:12', false, true],
    ['0', false, true],
    ['', false, false],
    ['  ', false, false],
    ['1:7x', false, false],
    ['0:12', true, false]
  ])('is %j with busy %j: %j', (text, busy, can) => {
    expect(canSetPoster(text, busy)).toBe(can)
  })
})

describe('selectedFigure on a video', () => {
  it('carries the src', () => {
    const editor = new Editor({
      element: null,
      extensions: editorExtensions,
      content: doc({
        type: 'video',
        attrs: {
          src: 'https://media.jnao.se/videos/p/a.mp4',
          poster: '/images/p/a.jpg'
        }
      })
    })
    editor.commands.setNodeSelection(0)
    expect(selectedFigure(editor.state)?.src).toBe(
      'https://media.jnao.se/videos/p/a.mp4'
    )
  })
})
