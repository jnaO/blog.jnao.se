import { getSchema, type JSONContent } from '@tiptap/core'
import {
  EditorState,
  TextSelection,
  type Transaction
} from '@tiptap/pm/state'
import { describe, expect, it } from 'vitest'
import { parseMarkdown } from '@/posts/markdown'
import { doc, paragraph, text } from '@/posts/testing'
import { editorExtensions } from './editorExtensions'
import {
  footnotePlugin,
  insertFootnote,
  noteKeyBlocked
} from './footnoteRules'
import { toMarkdown } from './toMarkdown'

const schema = getSchema(editorExtensions)

const ref = (
  label: string,
  number: number | null = null
) => ({
  type: 'footnoteReference',
  attrs: { label, number }
})

const note = (
  label: string,
  number: number | null,
  value?: string
): JSONContent => ({
  type: 'footnote',
  attrs: { label, number },
  ...(value ? { content: [text(value)] } : {})
})

const notes = (...content: JSONContent[]): JSONContent => ({
  type: 'footnotes',
  content
})

const stateOf = (json: JSONContent) =>
  EditorState.create({
    schema,
    doc: schema.nodeFromJSON(json),
    plugins: [footnotePlugin()]
  })

const apply = (
  state: EditorState,
  edit: (tr: Transaction) => void
) => {
  const tr = state.tr
  edit(tr)
  return state.apply(tr)
}

const json = (state: EditorState) => state.doc.toJSON()

// Writes and re-reads the body as savePost does.
const roundTrips = (state: EditorState) =>
  expect(() =>
    parseMarkdown(toMarkdown(state.doc.toJSON()))
  ).not.toThrow()

// doc(p('A', ref a, ' B', ref b), notes(a, b)): ref a at 2, ref b at 5, the paragraph ends at 6, note a's text runs 9–16.
const twoNotes = () =>
  stateOf(
    doc(
      paragraph(
        text('A'),
        ref('a', 1),
        text(' B'),
        ref('b', 2)
      ),
      notes(
        note('a', 1, 'Note A.'),
        note('b', 2, 'Note B.')
      )
    )
  )

describe('insertFootnote', () => {
  it('puts a reference at the caret and the caret in a new note at the end', () => {
    let state = stateOf(doc(paragraph(text('ab'))))
    state = state.apply(
      state.tr.setSelection(
        TextSelection.create(state.doc, 2)
      )
    )
    let next: Transaction | undefined
    expect(
      insertFootnote(state, (tr) => {
        next = tr
      })
    ).toBe(true)
    state = state.apply(next as Transaction)
    expect(json(state)).toEqual(
      doc(
        paragraph(text('a'), ref('1', 1), text('b')),
        notes(note('1', 1))
      )
    )
    expect(state.selection.$from.parent.type.name).toBe(
      'footnote'
    )
    state = state.apply(state.tr.insertText('Typed note.'))
    expect(json(state).content[1]).toEqual(
      notes(note('1', 1, 'Typed note.'))
    )
    roundTrips(state)
  })

  it('takes the smallest unused label and the note goes in reference order', () => {
    let state = twoNotes()
    state = state.apply(
      state.tr.setSelection(
        TextSelection.create(state.doc, 1)
      )
    )
    let next: Transaction | undefined
    insertFootnote(state, (tr) => {
      next = tr
    })
    state = state.apply(next as Transaction)
    state = state.apply(state.tr.insertText('First.'))
    expect(json(state)).toEqual(
      doc(
        paragraph(
          ref('1', 1),
          text('A'),
          ref('a', 2),
          text(' B'),
          ref('b', 3)
        ),
        notes(
          note('1', 1, 'First.'),
          note('a', 2, 'Note A.'),
          note('b', 3, 'Note B.')
        )
      )
    )
    roundTrips(state)
  })

  it('compares labels without regard to case', () => {
    let state = stateOf(
      doc(
        paragraph(text('A'), ref('X1', 1)),
        notes(note('x1', 1, 'N.'))
      )
    )
    state = state.apply(
      state.tr.setSelection(
        TextSelection.create(state.doc, 1)
      )
    )
    let next: Transaction | undefined
    insertFootnote(state, (tr) => {
      next = tr
    })
    state = state.apply(next as Transaction)
    expect(
      state.doc
        .child(1)
        .content.content.map((n) => n.attrs.label)
    ).toEqual(['1', 'x1'])
  })

  it('refuses a caret in a video caption', () => {
    const state = stateOf(
      doc({
        type: 'video',
        attrs: {
          src: 'https://media.jnao.se/videos/p/a.mp4',
          poster: '/a.jpg'
        },
        content: [text('Caption')]
      })
    )
    const at = state.apply(
      state.tr.setSelection(
        TextSelection.create(state.doc, 2)
      )
    )
    expect(insertFootnote(at)).toBe(false)
  })

  it('refuses a caret where a reference cannot go', () => {
    const state = stateOf(
      doc({
        type: 'pullQuote',
        content: [text('Quote')]
      })
    )
    const at = state.apply(
      state.tr.setSelection(
        TextSelection.create(state.doc, 2)
      )
    )
    expect(insertFootnote(at)).toBe(false)
  })
})

describe('footnotePlugin', () => {
  it('keeps the note of a deleted reference after the referenced notes', () => {
    const state = apply(twoNotes(), (tr) => tr.delete(2, 3))
    expect(json(state)).toEqual(
      doc(
        paragraph(text('A B'), ref('b', 1)),
        notes(
          note('b', 1, 'Note B.'),
          note('a', 2, 'Note A.')
        )
      )
    )
    roundTrips(state)
  })

  it('keeps every note when the last reference goes', () => {
    let state = twoNotes()
    state = apply(state, (tr) => tr.delete(5, 6))
    state = apply(state, (tr) => tr.delete(2, 3))
    expect(json(state)).toEqual(
      doc(
        paragraph(text('A B')),
        notes(
          note('a', 1, 'Note A.'),
          note('b', 2, 'Note B.')
        )
      )
    )
    roundTrips(state)
  })

  it('gives a kept note back to a reference with its label', () => {
    let state = apply(twoNotes(), (tr) => tr.delete(2, 3))
    state = apply(state, (tr) =>
      tr.insert(1, schema.nodeFromJSON(ref('A')))
    )
    expect(json(state)).toEqual(
      doc(
        paragraph(ref('A', 1), text('A B'), ref('b', 2)),
        notes(
          note('a', 1, 'Note A.'),
          note('b', 2, 'Note B.')
        )
      )
    )
  })

  it('gives a pasted duplicate reference a new label and a copy of its note', () => {
    const start = twoNotes()
    const copy = start.doc.slice(2, 3)
    const state = apply(start, (tr) =>
      tr.replace(6, 6, copy)
    )
    expect(json(state)).toEqual(
      doc(
        paragraph(
          text('A'),
          ref('a', 1),
          text(' B'),
          ref('b', 2),
          ref('1', 3)
        ),
        notes(
          note('a', 1, 'Note A.'),
          note('b', 2, 'Note B.'),
          note('1', 3, 'Note A.')
        )
      )
    )
    roundTrips(state)
  })

  it('gives a reference with no note an empty note', () => {
    const start = stateOf(doc(paragraph(text('A'))))
    const state = apply(start, (tr) =>
      tr.insert(2, schema.nodeFromJSON(ref('n')))
    )
    expect(json(state)).toEqual(
      doc(
        paragraph(text('A'), ref('n', 1)),
        notes(note('n', 1))
      )
    )
  })

  it('renumbers and reorders the notes after paragraphs are reordered', () => {
    const start = stateOf(
      doc(
        paragraph(text('A'), ref('a', 1)),
        paragraph(text('B'), ref('b', 2)),
        notes(
          note('a', 1, 'Note A.'),
          note('b', 2, 'Note B.')
        )
      )
    )
    const second = start.doc.child(1)
    const firstSize = start.doc.child(0).nodeSize
    const state = apply(start, (tr) => {
      tr.delete(firstSize, firstSize + second.nodeSize)
      tr.insert(0, second)
    })
    expect(json(state)).toEqual(
      doc(
        paragraph(text('B'), ref('b', 1)),
        paragraph(text('A'), ref('a', 2)),
        notes(
          note('b', 1, 'Note B.'),
          note('a', 2, 'Note A.')
        )
      )
    )
    roundTrips(state)
  })

  it('moves footnotes back to the end when a block lands after them', () => {
    const start = twoNotes()
    const state = apply(start, (tr) =>
      tr.insert(
        tr.doc.content.size,
        schema.nodeFromJSON(paragraph(text('After')))
      )
    )
    expect(
      state.doc.content.content.map((n) => n.type.name)
    ).toEqual(['paragraph', 'paragraph', 'footnotes'])
    roundTrips(state)
  })

  it('removes a link mark from a reference and keeps it on the text', () => {
    const start = twoNotes()
    const state = apply(start, (tr) =>
      tr.addMark(
        1,
        4,
        schema.marks.link.create({ href: 'https://x.y' })
      )
    )
    const [a, reference, b] =
      state.doc.child(0).content.content
    expect(a.marks.map((m) => m.type.name)).toEqual([
      'link'
    ])
    expect(reference.type.name).toBe('footnoteReference')
    expect(reference.marks).toEqual([])
    expect(b.marks.map((m) => m.type.name)).toEqual([
      'link'
    ])
    roundTrips(state)
  })

  it('leaves a doc in shape untouched', () => {
    const start = twoNotes()
    const state = apply(start, (tr) =>
      tr.insertText('x', 1)
    )
    expect(json(state).content[1]).toEqual(
      json(start).content[1]
    )
  })
})

describe('noteKeyBlocked', () => {
  const inNote = (pos: number) => {
    const state = twoNotes()
    return state.apply(
      state.tr.setSelection(
        TextSelection.create(state.doc, pos)
      )
    )
  }
  it('blocks Enter anywhere in a note', () => {
    expect(noteKeyBlocked(inNote(12), 'Enter')).toBe(true)
  })

  it('blocks Backspace at a note start and Delete at its end', () => {
    expect(noteKeyBlocked(inNote(9), 'Backspace')).toBe(
      true
    )
    expect(noteKeyBlocked(inNote(16), 'Delete')).toBe(true)
    expect(noteKeyBlocked(inNote(12), 'Backspace')).toBe(
      false
    )
  })

  it('blocks nothing outside notes', () => {
    expect(noteKeyBlocked(inNote(1), 'Enter')).toBe(false)
  })
})
