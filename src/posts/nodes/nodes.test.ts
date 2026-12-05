import type { JSONContent } from '@tiptap/core'
import { describe, expect, it } from 'vitest'
import {
  parseMarkdown,
  serializeMarkdown
} from '../markdown'
import {
  attributes,
  doc,
  link,
  paragraph,
  renderHtml,
  text
} from '../testing'
import {
  FIGURE_FLOATS,
  FIGURE_SIZES,
  type FigureFloat,
  type FigureSize
} from './figure'

const SRC = '/images/sample/photo.jpg'

const figure = (
  attrs: {
    alt?: string
    size?: FigureSize
    float?: FigureFloat
    width?: number
    height?: number
  } = {},
  ...caption: JSONContent[]
): JSONContent => ({
  type: 'figure',
  attrs: {
    src: SRC,
    alt: 'A photo',
    size: 'column',
    float: 'none',
    ...attrs
  },
  ...(caption.length > 0 ? { content: caption } : {})
})

const pullQuote = (...content: JSONContent[]) => ({
  type: 'pullQuote',
  content
})

const sectionBreak = { type: 'sectionBreak' }

const footnoteReference = (
  label: string,
  number: number
): JSONContent => ({
  type: 'footnoteReference',
  attrs: { label, number }
})

const footnote = (
  label: string,
  number: number,
  ...content: JSONContent[]
): JSONContent => ({
  type: 'footnote',
  attrs: { label, number },
  ...(content.length > 0 ? { content } : {})
})

const footnotes = (
  ...notes: JSONContent[]
): JSONContent => ({
  type: 'footnotes',
  content: notes
})

const expectRoundTrip = (json: JSONContent) => {
  const markdown = serializeMarkdown(json)
  expect(parseMarkdown(markdown)).toEqual(json)
  expect(serializeMarkdown(parseMarkdown(markdown))).toBe(
    markdown
  )
  return markdown
}

describe('figure', () => {
  describe.each(
    FIGURE_SIZES.flatMap((size) =>
      FIGURE_FLOATS.map((float) => [size, float] as const)
    )
  )('size %s, float %s', (size, float) => {
    it('round-trips and omits defaults on the open line', () => {
      const markdown = expectRoundTrip(
        doc(figure({ size, float }, text('Caption.')))
      )
      const words = [
        size === 'column' ? '' : ` ${size}`,
        float === 'none' ? '' : ` ${float}`
      ].join('')
      expect(markdown).toBe(
        `:::figure${words}\n![A photo](${SRC})\nCaption.\n:::`
      )
    })
  })

  it('round-trips without a caption', () => {
    expect(expectRoundTrip(doc(figure()))).toBe(
      `:::figure\n![A photo](${SRC})\n:::`
    )
  })

  it('round-trips a caption with quotes, italic and a link', () => {
    const markdown = expectRoundTrip(
      doc(
        figure(
          {},
          text('Said "hello", '),
          text('softly', [{ type: 'italic' }]),
          text(' at '),
          text('home', [link('https://example.com/')]),
          text('.')
        )
      )
    )
    expect(markdown).toContain(
      'Said "hello", *softly* at [home](https://example.com/).'
    )
  })

  it('escapes ] and \\ in the alt, and keeps "', () => {
    const alt = 'A "quoted" [bracket] and \\ slash'
    const markdown = expectRoundTrip(doc(figure({ alt })))
    expect(markdown).toContain(
      `![A "quoted" [bracket\\] and \\\\ slash](${SRC})`
    )
  })

  it('starts directly after a paragraph line', () => {
    expect(
      parseMarkdown(
        `Before.\n:::figure wide\n![A photo](${SRC})\n:::`
      )
    ).toEqual(
      doc(
        paragraph(text('Before.')),
        figure({ size: 'wide' })
      )
    )
  })

  it('ignores unknown words on the open line', () => {
    expect(
      parseMarkdown(
        `:::figure huge full left\n![A photo](${SRC})\n:::`
      )
    ).toEqual(doc(figure({ size: 'full', float: 'left' })))
  })

  it('never writes width and height', () => {
    expect(
      serializeMarkdown(
        doc(figure({ width: 1600, height: 1067 }))
      )
    ).toBe(`:::figure\n![A photo](${SRC})\n:::`)
  })

  it('renders figure.figure[data-size][data-float] around the print, then the figcaption', () => {
    const html = renderHtml(
      doc(
        figure(
          {
            size: 'wide',
            float: 'right',
            width: 1600,
            height: 1067
          },
          text('A '),
          text('caption', [{ type: 'italic' }])
        )
      )
    )
    expect(html).toMatch(
      /^<figure class="figure" data-size="wide" data-float="right">/
    )
    expect(attributes(html, 'img')).toMatchObject({
      src: SRC,
      alt: 'A photo',
      width: '1600',
      height: '1067',
      loading: 'lazy'
    })
    expect(attributes(html, 'canvas')).toMatchObject({
      'aria-hidden': 'true'
    })
    expect(html).toMatch(
      /<\/canvas>.*<figcaption>A <em>caption<\/em><\/figcaption><\/figure>$/
    )
  })

  it('renders no figcaption and no size attrs without a caption or measurement', () => {
    const html = renderHtml(doc(figure()))
    expect(html).toMatch(
      /^<figure class="figure" data-size="column" data-float="none">/
    )
    const img = attributes(html, 'img')
    expect(img).toMatchObject({ src: SRC, loading: 'lazy' })
    expect(img).not.toHaveProperty('width')
    expect(img).not.toHaveProperty('height')
    expect(html).not.toContain('<figcaption')
  })

  it.each([
    '/images/sample/a b.jpg',
    '/images/sample/photo (1).jpg',
    '/images/sample/a)b.jpg'
  ])('round-trips src %j in angle brackets', (src) => {
    const markdown = expectRoundTrip(
      doc({
        ...figure(),
        attrs: { ...figure().attrs, src }
      })
    )
    expect(markdown).toContain(`![A photo](<${src}>)`)
  })

  it.each(['', '/a<b.jpg', '/a>b.jpg', '/a\nb.jpg'])(
    'refuses to write src %j',
    (src) => {
      expect(() =>
        serializeMarkdown(
          doc({
            ...figure(),
            attrs: { ...figure().attrs, src }
          })
        )
      ).toThrow(/image src/)
    }
  )

  it('writes line breaks in the alt as spaces', () => {
    const markdown = serializeMarkdown(
      doc(figure({ alt: 'Line one\r\n  line two\nthree' }))
    )
    expect(parseMarkdown(markdown)).toEqual(
      doc(figure({ alt: 'Line one line two three' }))
    )
  })

  it('round-trips a caption that is exactly :::', () => {
    expectRoundTrip(doc(figure({}, text(':::'))))
  })

  it.each([
    ['a line break', [text('One\ntwo')]],
    ['a closing ::: line', [text('Caption\n:::')]],
    [
      'a hard break',
      [text('One'), { type: 'hardBreak' }, text('two')]
    ]
  ])(
    'refuses to write a caption with %s',
    (_case, caption) => {
      expect(() =>
        serializeMarkdown(doc(figure({}, ...caption)))
      ).toThrow(/caption/)
    }
  )
})

describe('pullQuote', () => {
  it('round-trips with inline marks', () => {
    expect(
      expectRoundTrip(
        doc(
          pullQuote(
            text('Words '),
            text('worth', [{ type: 'bold' }]),
            text(' repeating.')
          )
        )
      )
    ).toBe(':::pullquote\nWords **worth** repeating.\n:::')
  })

  it('refuses to write a line break', () => {
    expect(() =>
      serializeMarkdown(doc(pullQuote(text('One\ntwo'))))
    ).toThrow(/pull quote/)
  })

  it('renders aside.pull-quote > p', () => {
    expect(renderHtml(doc(pullQuote(text('Words.'))))).toBe(
      '<aside class="pull-quote"><p>Words.</p></aside>'
    )
  })
})

describe('sectionBreak', () => {
  it('round-trips as * * *', () => {
    expect(
      expectRoundTrip(
        doc(
          paragraph(text('Before.')),
          sectionBreak,
          paragraph(text('After.'))
        )
      )
    ).toBe('Before.\n\n* * *\n\nAfter.')
  })

  it.each(['---', '***', '___'])(
    'reads %s as a section break',
    (rule) => {
      expect(parseMarkdown(`Before.\n\n${rule}`)).toEqual(
        doc(paragraph(text('Before.')), sectionBreak)
      )
    }
  )

  it('renders hr.section-break', () => {
    expect(renderHtml(doc(sectionBreak))).toBe(
      '<hr class="section-break"/>'
    )
  })
})

describe('footnotes', () => {
  it('round-trips canonical Markdown byte for byte', () => {
    const markdown =
      'One[^1] and two[^note-b].\n\n[^1]: First note.\n\n[^note-b]: Second note.'
    expect(serializeMarkdown(parseMarkdown(markdown))).toBe(
      markdown
    )
    expect(parseMarkdown(markdown)).toEqual(
      doc(
        paragraph(
          text('One'),
          footnoteReference('1', 1),
          text(' and two'),
          footnoteReference('note-b', 2),
          text('.')
        ),
        footnotes(
          footnote('1', 1, text('First note.')),
          footnote('note-b', 2, text('Second note.'))
        )
      )
    )
  })

  it('round-trips from JSON', () => {
    expect(
      expectRoundTrip(
        doc(
          paragraph(
            text('Words'),
            footnoteReference('a', 1)
          ),
          footnotes(footnote('a', 1, text('Note.')))
        )
      )
    ).toBe('Words[^a]\n\n[^a]: Note.')
  })

  it('keeps a note whose text is only a URL', () => {
    expect(
      parseMarkdown(
        'Words[^3]\n\n[^3]: https://example.com/a'
      )
    ).toEqual(
      doc(
        paragraph(text('Words'), footnoteReference('3', 1)),
        footnotes(
          footnote(
            '3',
            1,
            text('https://example.com/a', [
              link('https://example.com/a')
            ])
          )
        )
      )
    )
  })

  it('starts the notes directly under a paragraph line', () => {
    expect(parseMarkdown('Words[^1]\n[^1]: Note.')).toEqual(
      doc(
        paragraph(text('Words'), footnoteReference('1', 1)),
        footnotes(footnote('1', 1, text('Note.')))
      )
    )
  })

  it('reads an escaped \\[^1\\] as text and writes it back escaped', () => {
    const markdown = 'Not a note \\[^1\\].'
    expect(parseMarkdown(markdown)).toEqual(
      doc(paragraph(text('Not a note [^1].')))
    )
    expect(
      serializeMarkdown(
        doc(paragraph(text('Not a note [^1].')))
      )
    ).toBe(markdown)
  })

  it('keeps italic and link marks in a note', () => {
    const json = doc(
      paragraph(text('Words'), footnoteReference('1', 1)),
      footnotes(
        footnote(
          '1',
          1,
          text('See '),
          text('this', [{ type: 'italic' }]),
          text(' at '),
          text('home', [link('https://example.com/')]),
          text('.')
        )
      )
    )
    expect(expectRoundTrip(json)).toBe(
      'Words[^1]\n\n[^1]: See *this* at [home](https://example.com/).'
    )
  })

  it.each(['a b', 'a]b', 'a[b', ''])(
    'refuses to write the label %j',
    (label) => {
      expect(() =>
        serializeMarkdown(
          doc(paragraph(footnoteReference(label, 1)))
        )
      ).toThrow(/footnote label/)
    }
  )

  it('numbers notes by first reference and sorts them into that order', () => {
    const parsed = parseMarkdown(
      'A[^z] b[^a] c[^m].\n\n[^a]: Two.\n\n[^m]: Three.\n\n[^z]: One.'
    )
    expect(parsed).toEqual(
      doc(
        paragraph(
          text('A'),
          footnoteReference('z', 1),
          text(' b'),
          footnoteReference('a', 2),
          text(' c'),
          footnoteReference('m', 3),
          text('.')
        ),
        footnotes(
          footnote('z', 1, text('One.')),
          footnote('a', 2, text('Two.')),
          footnote('m', 3, text('Three.'))
        )
      )
    )
    expect(serializeMarkdown(parsed)).toBe(
      'A[^z] b[^a] c[^m].\n\n[^z]: One.\n\n[^a]: Two.\n\n[^m]: Three.'
    )
  })

  it('numbers references inside lists and blockquotes in document order', () => {
    const parsed = parseMarkdown(
      '> Quoted[^q].\n\n- Item[^i].\n\n[^i]: I.\n\n[^q]: Q.'
    )
    const notes = parsed.content?.at(-1)?.content ?? []
    expect(notes.map((note) => note.attrs)).toEqual([
      { label: 'q', number: 1 },
      { label: 'i', number: 2 }
    ])
  })

  it('numbers a reference whose label differs from its note only in case', () => {
    expect(
      parseMarkdown(
        'A[^Src] b[^x].\n\n[^x]: X.\n\n[^src]: S.'
      )
    ).toEqual(
      doc(
        paragraph(
          text('A'),
          footnoteReference('Src', 1),
          text(' b'),
          footnoteReference('x', 2),
          text('.')
        ),
        footnotes(
          footnote('src', 1, text('S.')),
          footnote('x', 2, text('X.'))
        )
      )
    )
  })

  it('never writes the number', () => {
    expect(
      serializeMarkdown(
        doc(
          paragraph(text('A'), footnoteReference('x', 7)),
          footnotes(footnote('x', 7, text('Note.')))
        )
      )
    ).toBe('A[^x]\n\n[^x]: Note.')
  })

  it('throws when rendering a reference or a note with no number', () => {
    expect(() =>
      renderHtml(
        doc(
          paragraph(
            text('A'),
            footnoteReference(
              'x',
              null as unknown as number
            )
          )
        )
      )
    ).toThrow(/footnote \[\^x\] has no number/)
    expect(() =>
      renderHtml(
        doc(
          footnotes(
            footnote(
              'x',
              null as unknown as number,
              text('N')
            )
          )
        )
      )
    ).toThrow(/footnote \[\^x\] has no number/)
  })

  it('reads [^a](url) as a link with the text ^a and round-trips it', () => {
    const json = parseMarkdown(
      'See [^a](https://x.y) here.'
    )
    expect(json).toEqual(
      doc(
        paragraph(
          text('See '),
          text('^a', [link('https://x.y')]),
          text(' here.')
        )
      )
    )
    expectRoundTrip(json)
  })

  it('renders a reference as sup.footnote-ref > a', () => {
    expect(
      renderHtml(
        doc(paragraph(text('A'), footnoteReference('x', 2)))
      )
    ).toBe(
      '<p>A<sup class="footnote-ref"><a href="#fn-2" id="fnref-2" aria-label="Footnote 2">2</a></sup></p>'
    )
  })

  it('renders the notes as section.footnotes > ol > li with a backlink', () => {
    expect(
      renderHtml(
        doc(
          footnotes(
            footnote(
              'x',
              1,
              text('Note '),
              text('one', [{ type: 'italic' }])
            ),
            footnote('y', 2, text('Two.'))
          )
        )
      )
    ).toBe(
      '<section class="footnotes" aria-label="Footnotes"><ol>' +
        '<li id="fn-1"><p>Note <em>one</em></p><a class="footnote-backref" href="#fnref-1" aria-label="Back to reference 1"></a></li>' +
        '<li id="fn-2"><p>Two.</p><a class="footnote-backref" href="#fnref-2" aria-label="Back to reference 2"></a></li>' +
        '</ol></section>'
    )
  })

  it('refuses to write a note with a line break', () => {
    expect(() =>
      serializeMarkdown(
        doc(footnotes(footnote('1', 1, text('One\ntwo'))))
      )
    ).toThrow(/footnote/)
  })
})

it('round-trips every custom block in one document', () => {
  expectRoundTrip(
    doc(
      paragraph(text('Intro.')),
      figure({ size: 'full' }, text('Wide view.')),
      pullQuote(text('Quoted.')),
      sectionBreak,
      figure({ float: 'left' }),
      paragraph(text('Outro.'))
    )
  )
})
