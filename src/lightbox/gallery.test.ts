import { describe, expect, it } from 'vitest'
import { inDocumentOrder, step } from './gallery'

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

  it('keeps images and videos in one page order', () => {
    const lead = { ...at(1), kind: 'image' }
    const clip = { ...at(3), kind: 'video' }
    const figure = { ...at(2), kind: 'image' }
    expect(
      inDocumentOrder([clip, lead, figure]).map(
        (each) => each.kind
      )
    ).toEqual(['image', 'image', 'video'])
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

describe('step', () => {
  it('moves by delta inside the list', () => {
    expect(step(1, 1, 4)).toBe(2)
    expect(step(2, -1, 4)).toBe(1)
  })

  it('stops at the first and last image, with no wrap-around', () => {
    expect(step(0, -1, 4)).toBe(0)
    expect(step(3, 1, 4)).toBe(3)
  })

  it('stays put with one image', () => {
    expect(step(0, 1, 1)).toBe(0)
    expect(step(0, -1, 1)).toBe(0)
  })
})
