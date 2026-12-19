// The viewer's image order and stepping. Pure; LightboxProvider.tsx
// and Lightbox.tsx feed it elements and indexes.

// Node.DOCUMENT_POSITION_FOLLOWING; Node is not defined outside a
// browser.
const FOLLOWING = 4

// A copy of elements sorted into document order.
export function inDocumentOrder<
  T extends { compareDocumentPosition(other: T): number }
>(elements: readonly T[]): T[] {
  return [...elements].sort((a, b) =>
    a.compareDocumentPosition(b) & FOLLOWING ? -1 : 1
  )
}

// index + delta, clamped to the list: no wrap-around.
export const step = (
  index: number,
  delta: number,
  count: number
) => Math.min(Math.max(index + delta, 0), count - 1)
