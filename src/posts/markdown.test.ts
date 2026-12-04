import type { JSONContent } from '@tiptap/core'
import { describe, expect, it } from 'vitest'
import {
  parseMarkdown,
  serializeMarkdown
} from './markdown'
import { doc, paragraph, renderHtml, text } from './testing'

const roundTrip = (json: JSONContent) =>
  parseMarkdown(serializeMarkdown(json))

// Fixtures are in the parser's output shape: default attrs are omitted.
const standardBlocks: Record<string, JSONContent> = {
  paragraph: doc(paragraph(text('Plain paragraph.'))),
  h2: doc({
    type: 'heading',
    attrs: { level: 2 },
    content: [text('Second level')]
  }),
  h3: doc({
    type: 'heading',
    attrs: { level: 3 },
    content: [text('Third level')]
  }),
  bold: doc(
    paragraph(
      text('Some '),
      text('bold', [{ type: 'bold' }]),
      text(' text.')
    )
  ),
  italic: doc(
    paragraph(
      text('Some '),
      text('italic', [{ type: 'italic' }]),
      text(' text.')
    )
  ),
  link: doc(
    paragraph(
      text('A '),
      text('link', [
        {
          type: 'link',
          attrs: {
            href: 'https://example.com/',
            title: null
          }
        }
      ]),
      text('.')
    )
  ),
  blockquote: doc({
    type: 'blockquote',
    content: [paragraph(text('Quoted words.'))]
  }),
  bulletList: doc({
    type: 'bulletList',
    content: [
      {
        type: 'listItem',
        content: [paragraph(text('One'))]
      },
      {
        type: 'listItem',
        content: [paragraph(text('Two'))]
      }
    ]
  }),
  orderedList: doc({
    type: 'orderedList',
    content: [
      {
        type: 'listItem',
        content: [paragraph(text('First'))]
      },
      {
        type: 'listItem',
        content: [paragraph(text('Second'))]
      }
    ]
  }),
  orderedListFromThree: doc({
    type: 'orderedList',
    attrs: { start: 3 },
    content: [
      {
        type: 'listItem',
        content: [paragraph(text('Third'))]
      }
    ]
  }),
  inlineCode: doc(
    paragraph(
      text('Run '),
      text('next dev', [{ type: 'code' }]),
      text(' now.')
    )
  ),
  hardBreak: doc(
    paragraph(
      text('Line one'),
      { type: 'hardBreak' },
      text('line two')
    )
  )
}

describe('markdown', () => {
  it('runs without a DOM', () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
  })

  describe.each(Object.entries(standardBlocks))(
    '%s',
    (_name, json) => {
      it('round-trips JSON → Markdown → JSON', () => {
        expect(roundTrip(json)).toEqual(json)
      })

      it('round-trips canonical Markdown → Markdown', () => {
        const canonical = serializeMarkdown(json)
        expect(
          serializeMarkdown(parseMarkdown(canonical))
        ).toBe(canonical)
      })
    }
  )

  it('writes a hard break as two trailing spaces', () => {
    expect(
      serializeMarkdown(standardBlocks.hardBreak)
    ).toBe('Line one  \nline two')
  })

  it('reads # H1 and #### H4 as paragraphs', () => {
    expect(parseMarkdown('# Top\n\n#### Deep')).toEqual(
      doc(paragraph(text('Top')), paragraph(text('Deep')))
    )
  })

  it('reads raw HTML as literal text', () => {
    const html = renderHtml(
      parseMarkdown('<div class="x">Hi</div>')
    )
    expect(html).toContain(
      '&lt;div class=&quot;x&quot;&gt;'
    )
    expect(html).not.toContain('<div')
  })

  it('renders inline code as <code>', () => {
    expect(renderHtml(standardBlocks.inlineCode)).toBe(
      '<p>Run <code>next dev</code> now.</p>'
    )
  })

  it('renders a link as a plain <a href>', () => {
    expect(renderHtml(standardBlocks.link)).toBe(
      '<p>A <a href="https://example.com/">link</a>.</p>'
    )
  })
})
