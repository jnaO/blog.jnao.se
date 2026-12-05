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

const VIDEO = (open: string) =>
  `:::video${open}\nhttps://media.jnao.se/videos/a/b.mp4\n![A](/a.jpg)`

describe('unsupported Markdown', () => {
  it.each([
    [
      'a bad start',
      `${VIDEO(' start=1:60')}\n:::`,
      /video start must be a time like 1:42: "start=1:60"/
    ],
    [
      'an unreadable start',
      `${VIDEO(' start=soon')}\n:::`,
      /video start must be a time like 1:42: "start=soon"/
    ],
    [
      'two starts',
      `${VIDEO(' start=1 start=2')}\n:::`,
      /video start must be a time like 1:42/
    ],
    [
      'an http src',
      ':::video\nhttp://media.jnao.se/videos/a/b.mp4\n![A](/a.jpg)\n:::',
      /video src must be https:\/\/media\.jnao\.se\/videos\/<slug>\/<name>\.mp4: "http:\/\/media/
    ],
    [
      'another host',
      ':::video\nhttps://example.com/videos/a/b.mp4\n![A](/a.jpg)\n:::',
      /video src must be/
    ],
    [
      'a src that is not .mp4',
      ':::video\nhttps://media.jnao.se/videos/a/b.mov\n![A](/a.jpg)\n:::',
      /video src must be/
    ]
  ])(
    'rejects a video with %s, saying what is wrong',
    (_case, markdown, message) => {
      expect(() => parseMarkdown(markdown)).toThrow(message)
    }
  )

  it.each([
    [
      'a missing poster',
      ':::video\nhttps://media.jnao.se/videos/a/b.mp4\n:::'
    ],
    ['a two-line caption', `${VIDEO('')}\nOne\nTwo\n:::`],
    ['an unclosed video', VIDEO('')]
  ])(
    'rejects a video with %s as malformed',
    (_case, markdown) => {
      expect(() => parseMarkdown(markdown)).toThrow(
        /malformed or unknown block: ":::video/
      )
    }
  )

  it('rejects two videos with the same id', () => {
    expect(() =>
      parseMarkdown(
        `${VIDEO('')}\n:::\n\n:::video wide\nhttps://media.jnao.se/videos/c/b.mp4\n![A](/a.jpg)\n:::`
      )
    ).toThrow(/video id "video-b" is used twice/)
  })

  it.each([
    ['an H1', '# Top', /heading level 1/],
    ['a setext H1', 'Top\n===', /heading level 1/],
    ['an H4', '#### Deep', /heading level 4/],
    ['an H6', '###### Deepest', /heading level 6/],
    [
      'a fenced code block',
      '```js\nx()\n```',
      /code block/
    ],
    ['an indented code block', '    x()', /code block/],
    [
      'strikethrough',
      'A ~~struck~~ word.',
      /strikethrough/
    ],
    ['a table', '| a | b |\n|---|---|\n| 1 | 2 |', /table/],
    ['a task list', '- [ ] todo', /task list/],
    ['block HTML', '<div class="x">Hi</div>', /HTML/],
    ['inline HTML', 'A <span>word</span>.', /HTML/],
    [
      'a bare image',
      '![Alt](/images/a.jpg)',
      /inside :::figure/
    ],
    [
      'an inline image',
      'Text ![Alt](/images/a.jpg) text.',
      /inside :::figure/
    ],
    [
      'an image in a link',
      '[![Alt](/a.jpg)](https://example.com/)',
      /inside :::figure/
    ],
    [
      'an image in a caption',
      ':::figure\n![A](/a.jpg)\nSee ![B](/b.jpg)\n:::',
      /inside :::figure/
    ],
    [
      'a two-line caption',
      ':::figure\n![A](/a.jpg)\nOne\nTwo\n:::',
      /malformed or unknown block: ":::figure/
    ],
    [
      'a blank line inside a figure',
      ':::figure\n\n![A](/a.jpg)\n:::',
      /malformed or unknown block: ":::figure/
    ],
    [
      'an unclosed figure',
      ':::figure\n![A](/a.jpg)',
      /malformed or unknown block: ":::figure/
    ],
    [
      'extra words on a pull quote',
      ':::pullquote extra\nWords.\n:::',
      /malformed or unknown block: ":::pullquote extra/
    ],
    [
      'a two-line pull quote',
      ':::pullquote\nOne\nTwo\n:::',
      /malformed or unknown block: ":::pullquote"/
    ],
    [
      'an unknown container',
      ':::note\nHi\n:::',
      /malformed or unknown block: ":::note"/
    ],
    [
      'a container line in a list item',
      '- :::note\n- next',
      /malformed or unknown block: ":::note"/
    ],
    [
      'a malformed figure in a blockquote',
      '> :::figure\n> nothing',
      /malformed or unknown block: ":::figure/
    ],
    [
      'a reference with no definition',
      'A[^1] b[^2].\n\n[^1]: One.',
      /footnote \[\^2\] has no definition/
    ],
    [
      'a definition with no reference',
      'A[^1].\n\n[^1]: One.\n\n[^2]: Two.',
      /footnote \[\^2\] is never referenced/
    ],
    [
      'a label defined twice',
      'A[^1].\n\n[^1]: One.\n\n[^1]: Again.',
      /footnote \[\^1\] is defined twice/
    ],
    [
      'a label referenced twice',
      'A[^1] b[^1].\n\n[^1]: One.',
      /footnote \[\^1\] is referenced more than once/
    ],
    [
      'a paragraph after the definitions',
      'A[^1].\n\n[^1]: One.\n\nAfter the notes.',
      /footnotes must be the last block in the post: "After the notes\."/
    ],
    [
      'definitions in the middle of the post',
      'A[^1].\n\n[^1]: One.\n\n* * *\n\nB[^2].\n\n[^2]: Two.',
      /footnotes must be the last block in the post: "\* \* \*"/
    ],
    [
      'a definition in a blockquote',
      'A[^1].\n\n> [^1]: One.',
      /footnotes must be the last block in the post: "\[\^1\]: One\."/
    ],
    [
      'a definition in a list item',
      'A[^1].\n\n- [^1]: One.',
      /footnotes must be the last block in the post: "\[\^1\]: One\."/
    ],
    [
      'a definition over two lines',
      'A[^1].\n\n[^1]: One\nand more.',
      /footnote \[\^1\] must be on one line: "and more\."/
    ],
    [
      'a reference in a figure caption',
      'A[^1].\n\n:::figure\n![A](/a.jpg)\nSee[^2].\n:::\n\n[^1]: One.\n\n[^2]: Two.',
      /footnote \[\^2\] cannot be in a figure caption/
    ],
    [
      'a reference in a video caption',
      `A[^1].\n\n${VIDEO('')}\nSee[^2].\n:::\n\n[^1]: One.\n\n[^2]: Two.`,
      /footnote \[\^2\] cannot be in a video caption/
    ],
    [
      'a reference in a pull quote',
      ':::pullquote\nQuote[^1].\n:::\n\n[^1]: One.',
      /footnote \[\^1\] cannot be in a pull quote/
    ],
    [
      'a reference in link text',
      'See [the note [^a]](https://x.y) here.\n\n[^a]: Note.',
      /footnote \[\^a\] cannot be in a link/
    ],
    [
      'an empty definition',
      'A[^a].\n\n[^a]:',
      /footnote \[\^a\] is empty/
    ],
    [
      'a block line after a note',
      'A[^a].\n\n[^a]: Note.\n## Heading',
      /footnotes must be the last block in the post: "## Heading"/
    ],
    [
      'labels that differ only in case, defined twice',
      'A[^a].\n\n[^a]: One.\n\n[^A]: Two.',
      /footnote \[\^A\] is defined twice/
    ],
    [
      'labels that differ only in case, referenced twice',
      'A[^a] b[^A].\n\n[^a]: One.',
      /footnote \[\^A\] is referenced more than once/
    ],
    [
      'a reference in a note',
      'A[^1].\n\n[^1]: See[^2].\n\n[^2]: Two.',
      /footnote \[\^2\] cannot be in a footnote/
    ]
  ])('throws on %s', (_case, markdown, message) => {
    expect(() => parseMarkdown(markdown)).toThrow(message)
  })

  it('matches references to definitions without regard to case', () => {
    expect(() =>
      parseMarkdown('A[^Note].\n\n[^note]: One.')
    ).not.toThrow()
  })

  it('accepts a link reference definition after the notes', () => {
    expect(() =>
      parseMarkdown(
        'A[^1] [x].\n\n[^1]: One.\n\n[x]: https://example.com/'
      )
    ).not.toThrow()
  })

  it('accepts reference-style links', () => {
    expect(
      parseMarkdown(
        'A [link][x].\n\n[x]: https://example.com/'
      )
    ).toEqual(
      doc(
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
      )
    )
  })
})
