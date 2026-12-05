import { isHistoryTransaction } from '@tiptap/pm/history'
import type { Node } from '@tiptap/pm/model'
import {
  Plugin,
  PluginKey,
  type Transaction
} from '@tiptap/pm/state'
import { ReplaceAroundStep } from '@tiptap/pm/transform'

// Transaction meta that lets a transaction change a guarded block's type or parent.
export const ALLOW_BLOCK_CHANGE = 'allowBlockChange'

// Textblocks whose type and parent only change through a transaction marked ALLOW_BLOCK_CHANGE.
export const GUARDED_BLOCKS = new Set([
  'figure',
  'video',
  'pullQuote',
  'footnote'
])

const isGuarded = (node: Node) =>
  GUARDED_BLOCKS.has(node.type.name)

// True when no step of tr changes a guarded block's type (a ReplaceAroundStep over exactly that node, as setBlockType makes) or moves it into another parent (a ReplaceAroundStep whose gap holds it, as wrapping and lifting make). Deletions and setNodeMarkup with the same type pass.
export const keepsGuardedBlocks = (tr: Transaction) =>
  tr.steps.every((step, index) => {
    if (!(step instanceof ReplaceAroundStep)) return true
    const doc = tr.docs[index]
    const { from, to, gapFrom, gapTo, slice } = step
    const node = doc.nodeAt(from)
    if (
      node &&
      gapFrom === from + 1 &&
      gapTo === to - 1 &&
      from + node.nodeSize === to
    ) {
      return (
        !isGuarded(node) ||
        slice.content.firstChild?.type === node.type
      )
    }
    let kept = true
    doc.nodesBetween(gapFrom, gapTo, (child) => {
      if (isGuarded(child)) kept = false
      return kept
    })
    return kept
  })

const key = new PluginKey('blockGuard')

// Drops any transaction that turns a figure, pull quote or note into another block type or wraps it, unless marked ALLOW_BLOCK_CHANGE or made by undo or redo. A space typed inside one is inserted as text, so no textblock or wrapping input rule runs there.
export const blockGuardPlugin = () =>
  new Plugin({
    key,
    filterTransaction: (tr) =>
      !tr.docChanged ||
      tr.getMeta(ALLOW_BLOCK_CHANGE) === true ||
      isHistoryTransaction(tr) ||
      keepsGuardedBlocks(tr),
    props: {
      handleTextInput(view, from, to, text) {
        const { $from } = view.state.selection
        if (text !== ' ' || !isGuarded($from.parent)) {
          return false
        }
        view.dispatch(
          view.state.tr.insertText(text, from, to)
        )
        return true
      }
    }
  })
