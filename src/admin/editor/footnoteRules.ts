import { Fragment, type Node } from '@tiptap/pm/model'
import {
  type EditorState,
  Plugin,
  PluginKey,
  TextSelection,
  type Transaction
} from '@tiptap/pm/state'
import { fold } from '@/posts/footnotes'

const REFERENCE = 'footnoteReference'
const NOTES = 'footnotes'
const NOTE = 'footnote'

type Located = { node: Node; pos: number }

const labelOf = (node: Node) =>
  typeof node.attrs.label === 'string' &&
  node.attrs.label !== ''
    ? node.attrs.label
    : undefined

const scan = (doc: Node) => {
  const references: Located[] = []
  const blocks: Located[] = []
  doc.descendants((node, pos) => {
    if (node.type.name === REFERENCE) {
      references.push({ node, pos })
    }
    if (node.type.name === NOTES) {
      blocks.push({ node, pos })
      return false
    }
    return true
  })
  return { references, blocks }
}

const allLabels = (
  references: Located[],
  blocks: Located[]
) => {
  const labels = new Set<string>()
  for (const { node } of references) {
    const label = labelOf(node)
    if (label) labels.add(fold(label))
  }
  for (const { node } of blocks) {
    node.forEach((note) => {
      const label = labelOf(note)
      if (label) labels.add(fold(label))
    })
  }
  return labels
}

// The smallest positive integer, as a string, not in `used` (folded labels); adds it to `used`.
const freshLabel = (used: Set<string>) => {
  let number = 1
  while (used.has(String(number))) number++
  used.add(String(number))
  return String(number)
}

// The changes that bring a doc into the shape assertFootnotes accepts, numbered as numberFootnotes numbers it: notes in order of first reference, one per reference; a duplicate reference relabelled with a copy of its note; a reference with no note given an empty one; a note with no reference kept after the referenced notes, numbered on from them (toMarkdown does not write it); one footnotes block, last, or none; no link mark on a reference.
export const footnoteFix = (
  state: EditorState
): Transaction | null => {
  const { doc, schema, tr } = state
  const link = schema.marks.link
  const { references, blocks } = scan(doc)
  const notes = new Map<string, Node>()
  for (const { node } of blocks) {
    node.forEach((note) => {
      const label = labelOf(note)
      if (label && !notes.has(fold(label))) {
        notes.set(fold(label), note)
      }
    })
  }
  const used = allLabels(references, blocks)
  const seen = new Set<string>()
  const wanted: Node[] = []
  references.forEach(({ node, pos }) => {
    const written = labelOf(node)
    const existing = written
      ? notes.get(fold(written))
      : undefined
    const duplicate =
      written === undefined || seen.has(fold(written))
    const label = duplicate ? freshLabel(used) : written
    seen.add(fold(label))
    const number = wanted.length + 1
    wanted.push(
      schema.nodes[NOTE].create(
        {
          label:
            !duplicate && existing
              ? existing.attrs.label
              : label,
          number
        },
        existing?.content ?? Fragment.empty
      )
    )
    if (
      node.attrs.label !== label ||
      node.attrs.number !== number
    ) {
      tr.setNodeMarkup(pos, undefined, {
        ...node.attrs,
        label,
        number
      })
    }
    if (link && link.isInSet(node.marks)) {
      tr.removeMark(pos, pos + 1, link)
    }
  })

  for (const { node } of blocks) {
    node.forEach((note) => {
      const label = labelOf(note)
      if (!label || seen.has(fold(label))) return
      seen.add(fold(label))
      wanted.push(
        schema.nodes[NOTE].create(
          { label, number: wanted.length + 1 },
          note.content
        )
      )
    })
  }

  const [only] = blocks
  const inPlace =
    blocks.length === 1 &&
    only.pos + only.node.nodeSize === doc.content.size &&
    only.node.childCount === wanted.length &&
    wanted.every((note, index) => {
      const current = only.node.child(index)
      return (
        fold(labelOf(current) ?? '') ===
          fold(note.attrs.label) &&
        current.content.eq(note.content)
      )
    })
  if (inPlace) {
    let pos = only.pos + 1
    only.node.forEach((note, _offset, index) => {
      const number = index + 1
      if (note.attrs.number !== number) {
        tr.setNodeMarkup(pos, undefined, {
          ...note.attrs,
          number
        })
      }
      pos += note.nodeSize
    })
  } else if (blocks.length > 0 || wanted.length > 0) {
    for (const block of [...blocks].reverse()) {
      tr.delete(block.pos, block.pos + block.node.nodeSize)
    }
    if (wanted.length > 0) {
      tr.insert(
        tr.doc.content.size,
        schema.nodes[NOTES].create(null, wanted)
      )
    }
    if (tr.doc.childCount === 0) {
      tr.insert(0, schema.nodes.paragraph.create())
    }
  }
  return tr.docChanged ? tr : null
}

const key = new PluginKey('footnoteRules')

// Runs footnoteFix after every doc change, in the same dispatch. FootnoteReference and Footnote renderHTML throw without a number.
export const footnotePlugin = () =>
  new Plugin({
    key,
    appendTransaction: (transactions, _old, state) =>
      transactions.some((tr) => tr.docChanged)
        ? footnoteFix(state)
        : null
  })

// A ProseMirror command: a reference with a fresh label at the selection's end, its empty note in reference order, and the caret in that note.
export const insertFootnote = (
  state: EditorState,
  dispatch?: (tr: Transaction) => void
) => {
  const { schema, doc, selection } = state
  const { $to } = selection
  const referenceType = schema.nodes[REFERENCE]
  if (
    !$to.parent.canReplaceWith(
      $to.index(),
      $to.index(),
      referenceType
    )
  ) {
    return false
  }
  if (!dispatch) return true
  const { references, blocks } = scan(doc)
  const label = freshLabel(allLabels(references, blocks))
  const index = references.filter(
    ({ pos }) => pos < $to.pos
  ).length
  const tr = state.tr.insert(
    $to.pos,
    referenceType.create({ label })
  )
  const note = schema.nodes[NOTE].create({ label })
  const block = blocks.at(-1)
  let notePos: number
  if (block) {
    notePos = tr.mapping.map(block.pos) + 1
    for (
      let i = 0;
      i < Math.min(index, block.node.childCount);
      i++
    ) {
      notePos += block.node.child(i).nodeSize
    }
    tr.insert(notePos, note)
  } else {
    notePos = tr.doc.content.size + 1
    tr.insert(
      tr.doc.content.size,
      schema.nodes[NOTES].create(null, note)
    )
  }
  tr.setSelection(TextSelection.create(tr.doc, notePos + 1))
  tr.scrollIntoView()
  dispatch(tr)
  return true
}

// True for Enter anywhere in a note, Backspace at its start and Delete at its end.
export const noteKeyBlocked = (
  state: EditorState,
  pressed: 'Enter' | 'Backspace' | 'Delete'
) => {
  const { selection } = state
  const { $from } = selection
  if ($from.parent.type.name !== NOTE) return false
  if (pressed === 'Enter') return true
  if (!selection.empty) return false
  return pressed === 'Backspace'
    ? $from.parentOffset === 0
    : $from.parentOffset === $from.parent.content.size
}
