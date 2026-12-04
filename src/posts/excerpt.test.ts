import { describe, expect, it } from 'vitest'
import { excerpt } from './excerpt'
import { parseMarkdown } from './markdown'

const from = (markdown: string, max?: number) =>
  excerpt(parseMarkdown(markdown), max)

describe('excerpt', () => {
  it('returns the first paragraph as plain text', () => {
    expect(
      from(
        'Some **bold**, *italic*, `code` and [a link](https://x.se).\n\nSecond.'
      )
    ).toBe('Some bold, italic, code and a link.')
  })

  it('skips blocks before the first top-level paragraph', () => {
    expect(
      from(
        '## Heading\n\n:::figure\n![Alt](/a.png)\nCaption.\n:::\n\n- item\n\n> quoted\n\nThe paragraph.'
      )
    ).toBe('The paragraph.')
  })

  it('writes a hard break as a space and collapses whitespace', () => {
    expect(from('One line  \nnext   line.')).toBe(
      'One line next line.'
    )
  })

  it('leaves out footnote references without doubling a space', () => {
    expect(
      from(
        'One[^1] two [^b] three.\n\n[^1]: A.\n\n[^b]: B.'
      )
    ).toBe('One two three.')
  })

  it('is undefined without a paragraph', () => {
    expect(from('## Only a heading')).toBeUndefined()
    expect(from('')).toBeUndefined()
  })

  it('keeps text at exactly the maximum length', () => {
    expect(from('abcde fghij', 11)).toBe('abcde fghij')
  })

  it('cuts longer text at the last word that fits and adds an ellipsis', () => {
    expect(from('one two three four', 12)).toBe('one two…')
    expect(from('one two three four', 13)).toBe(
      'one two three…'
    )
  })

  it('drops punctuation left at the cut', () => {
    expect(from('one two, three four', 13)).toBe('one two…')
    expect(from('one two — three four', 14)).toBe(
      'one two…'
    )
  })

  it('cuts a single word longer than the maximum', () => {
    expect(from('abcdefghij', 5)).toBe('abcde…')
  })

  it('defaults to 200 characters before the ellipsis', () => {
    const words = Array.from({ length: 60 }, () => 'word')
    const result = from(words.join(' ')) ?? ''
    expect(result.endsWith('word…')).toBe(true)
    expect(result.length - 1).toBeLessThanOrEqual(200)
    expect(result.length - 1).toBeGreaterThan(190)
  })

  it('skips a first paragraph with no text', () => {
    expect(
      excerpt({
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'hardBreak' }]
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Real intro.' }]
          }
        ]
      })
    ).toBe('Real intro.')
  })

  it('cuts hard when the last word boundary keeps under half the length', () => {
    expect(from(`A ${'x'.repeat(30)}`, 10)).toBe(
      `A ${'x'.repeat(8)}…`
    )
  })

  it('never ends the excerpt in half an emoji', () => {
    expect(from(`${'x'.repeat(9)}😀more`, 10)).toBe(
      `${'x'.repeat(9)}😀…`
    )
  })

  it('never returns a bare ellipsis', () => {
    expect(from(`— ${'x'.repeat(30)}`, 10)).toBe(
      `— ${'x'.repeat(8)}…`
    )
  })
})
