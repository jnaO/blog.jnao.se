import { getSchema, type JSONContent } from '@tiptap/core'
import { setBlockType, wrapIn } from '@tiptap/pm/commands'
import { history, redo, undo } from '@tiptap/pm/history'
import { wrapInList } from '@tiptap/pm/schema-list'
import {
  EditorState,
  TextSelection,
  type Transaction
} from '@tiptap/pm/state'
import { describe, expect, it } from 'vitest'
import { doc, paragraph, text } from '@/posts/testing'
import {
  ALLOW_BLOCK_CHANGE,
  blockGuardPlugin
} from './blockGuard'
import { editorExtensions } from './editorExtensions'

const schema = getSchema(editorExtensions)
const plugin = blockGuardPlugin()

const figure: JSONContent = {
  type: 'figure',
  attrs: {
    src: '/a.jpg',
    alt: 'Alt',
    size: 'wide',
    float: 'left'
  },
  content: [text('Caption')]
}
const video: JSONContent = {
  type: 'video',
  attrs: {
    src: 'https://media.jnao.se/videos/p/punka.mp4',
    poster: '/images/p/punka.jpg'
  },
  content: [text('Caption')]
}
const pullQuote: JSONContent = {
  type: 'pullQuote',
  content: [text('Quote')]
}
const footnotes: JSONContent = {
  type: 'footnotes',
  content: [
    {
      type: 'footnote',
      attrs: { label: '1', number: 1 },
      content: [text('Note')]
    }
  ]
}
const withReference = paragraph(text('A'), {
  type: 'footnoteReference',
  attrs: { label: '1', number: 1 }
})

const stateAt = (json: JSONContent, pos: number) => {
  const state = EditorState.create({
    schema,
    doc: schema.nodeFromJSON(json),
    plugins: [plugin]
  })
  return state.apply(
    state.tr.setSelection(
      TextSelection.create(state.doc, pos)
    )
  )
}

type Command = (
  state: EditorState,
  dispatch: (tr: Transaction) => void
) => boolean

const run = (state: EditorState, command: Command) => {
  let next = state
  command(state, (tr) => {
    next = state.apply(tr)
  })
  return next
}

const heading = (level: number) =>
  setBlockType(schema.nodes.heading, { level })

// What a textblock-type input rule (`## `, `### `) dispatches for a marker typed at the start of the block: the marker deleted and the block type set.
const typedHeading =
  (marker: string): Command =>
  (state, dispatch) => {
    const start = state.selection.$from.start()
    const tr = state.tr.insertText(marker, start)
    tr.delete(start, start + marker.length)
    tr.setBlockType(start, start, schema.nodes.heading, {
      level: marker.length - 1
    })
    dispatch(tr)
    return true
  }

// What a wrapping input rule (`> `, `- `) dispatches for a marker typed at the start of the block.
const typedWrap =
  (marker: string, command: Command): Command =>
  (state, dispatch) => {
    const start = state.selection.$from.start()
    const typed = state.apply(
      state.tr.insertText(marker, start)
    )
    const deleted = typed.apply(
      typed.tr.delete(start, start + marker.length)
    )
    return command(deleted, dispatch)
  }

const cases: [string, JSONContent, number][] = [
  ['a figure caption', doc(figure), 3],
  ['a video caption', doc(video), 3],
  ['a pull quote', doc(pullQuote), 3],
  ['a footnote', doc(withReference, footnotes), 7]
]

describe('blockGuardPlugin', () => {
  describe.each(cases)('inside %s', (_name, json, pos) => {
    it.each([
      [
        'Mod-Alt-0 (setParagraph)',
        setBlockType(schema.nodes.paragraph)
      ],
      ['Mod-Alt-1 (heading 1)', heading(1)],
      ['Mod-Alt-2 (heading 2)', heading(2)],
      ['Mod-Alt-3 (heading 3)', heading(3)],
      ['blockquote', wrapIn(schema.nodes.blockquote)],
      ['bullet list', wrapInList(schema.nodes.bulletList)],
      [
        'ordered list',
        wrapInList(schema.nodes.orderedList)
      ],
      ['the ## input rule', typedHeading('## ')],
      ['the ### input rule', typedHeading('### ')],
      [
        'the > input rule',
        typedWrap('> ', wrapIn(schema.nodes.blockquote))
      ],
      [
        'the - input rule',
        typedWrap('- ', wrapInList(schema.nodes.bulletList))
      ]
    ])('keeps the block through %s', (_route, command) => {
      const state = stateAt(json, pos)
      const next = run(state, command as Command)
      expect(next.doc.eq(state.doc)).toBe(true)
    })

    it('lets typed text through without input rules', () => {
      const state = stateAt(json, pos)
      let next = state
      const view = {
        state,
        dispatch: (tr: Transaction) => {
          next = state.apply(tr)
        }
      }
      const handled = plugin.props.handleTextInput?.call(
        plugin,
        view as never,
        pos,
        pos,
        ' ',
        () => state.tr
      )
      expect(handled).toBe(true)
      expect(
        next.doc.textBetween(0, next.doc.content.size)
      ).toContain(' ')
      expect(next.doc.nodeAt(pos - 1)?.type).toBe(
        state.doc.nodeAt(pos - 1)?.type
      )
    })
  })

  it('allows a block change marked with ALLOW_BLOCK_CHANGE', () => {
    const state = stateAt(doc(pullQuote), 3)
    const next = run(state, (s, dispatch) =>
      setBlockType(schema.nodes.paragraph)(s, (tr) =>
        dispatch(tr.setMeta(ALLOW_BLOCK_CHANGE, true))
      )
    )
    expect(next.doc.child(0).type.name).toBe('paragraph')
  })

  it('allows attribute changes, edits and deletions', () => {
    const state = stateAt(
      doc(paragraph(text('p')), figure),
      5
    )
    const attrs = state.apply(
      state.tr.setNodeMarkup(3, undefined, {
        ...state.doc.child(1).attrs,
        size: 'full'
      })
    )
    expect(attrs.doc.child(1).attrs.size).toBe('full')
    const typed = state.apply(state.tr.insertText('x', 5))
    expect(typed.doc.child(1).textContent).toBe('Cxaption')
    const removed = state.apply(
      state.tr.delete(3, 3 + state.doc.child(1).nodeSize)
    )
    expect(removed.doc.childCount).toBe(1)
  })

  it('leaves paragraphs free to change', () => {
    const state = stateAt(doc(paragraph(text('p'))), 1)
    expect(
      run(state, heading(2)).doc.child(0).type.name
    ).toBe('heading')
  })

  describe('with undo history', () => {
    const withHistory = (
      json: JSONContent,
      pos: number
    ) => {
      const state = EditorState.create({
        schema,
        doc: schema.nodeFromJSON(json),
        plugins: [history(), plugin]
      })
      return state.apply(
        state.tr.setSelection(
          TextSelection.create(state.doc, pos)
        )
      )
    }

    const names = (state: EditorState) =>
      state.doc.content.content.map(
        (node) => node.type.name
      )

    it('undoes and redoes a pull quote toggled on and off', () => {
      const toggle =
        (name: 'pullQuote' | 'paragraph'): Command =>
        (s, dispatch) =>
          setBlockType(schema.nodes[name])(s, (tr) =>
            dispatch(tr.setMeta(ALLOW_BLOCK_CHANGE, true))
          )
      let state = withHistory(doc(paragraph(text('Q'))), 1)
      state = run(state, toggle('pullQuote'))
      expect(names(state)).toEqual(['pullQuote'])
      state = run(state, undo)
      expect(names(state)).toEqual(['paragraph'])
      state = run(state, redo)
      expect(names(state)).toEqual(['pullQuote'])
      state = run(state, toggle('paragraph'))
      expect(names(state)).toEqual(['paragraph'])
      state = run(state, undo)
      expect(names(state)).toEqual(['pullQuote'])
      state = run(state, redo)
      expect(names(state)).toEqual(['paragraph'])
    })

    it('undoes and redoes removing and inserting a figure', () => {
      let state = withHistory(
        doc(paragraph(text('p')), figure),
        1
      )
      const size = state.doc.child(1).nodeSize
      state = state.apply(state.tr.delete(3, 3 + size))
      expect(names(state)).toEqual(['paragraph'])
      state = run(state, undo)
      expect(names(state)).toEqual(['paragraph', 'figure'])
      state = run(state, redo)
      expect(names(state)).toEqual(['paragraph'])
    })

    it('undoes typing in a caption', () => {
      let state = withHistory(doc(figure), 3)
      state = state.apply(state.tr.insertText('x'))
      state = run(state, undo)
      expect(state.doc.child(0).textContent).toBe('Caption')
    })
  })
})
