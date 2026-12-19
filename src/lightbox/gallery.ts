// The viewer's image order. Pure; LightboxProvider.tsx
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
