import { describe, expect, it } from 'vitest'
import { inDocumentOrder } from './gallery'

// Node.DOCUMENT_POSITION_PRECEDING and _FOLLOWING.
const PRECEDING = 2
const FOLLOWING = 4

// A node at a position in the document; compareDocumentPosition
// reports where `other` lies relative to it.
const at = (position: number) => {
  const node = {
    position,
    compareDocumentPosition: (other: {
      position: number
    }) =>
      other.position < position
        ? PRECEDING
        : other.position > position
          ? FOLLOWING
          : 0
  }
  return node
}

describe('inDocumentOrder', () => {
  it('sorts elements into document order', () => {
    const [a, b, c, d] = [at(1), at(2), at(3), at(4)]
    expect(inDocumentOrder([c, a, d, b])).toEqual([
      a,
      b,
      c,
      d
    ])
  })

  it('does not change its argument', () => {
    const items = [at(2), at(1)]
    const copy = [...items]
    inDocumentOrder(items)
    expect(items).toEqual(copy)
  })

  it('returns an empty list for no elements', () => {
    expect(inDocumentOrder([])).toEqual([])
  })
})
