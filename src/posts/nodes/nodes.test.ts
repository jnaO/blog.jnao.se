import type { JSONContent } from '@tiptap/core'
import { describe, expect, it } from 'vitest'
import {
  parseMarkdown,
  serializeMarkdown
} from '../markdown'
import {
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

  it('renders figure.figure[data-size][data-float] > img + figcaption', () => {
    expect(
      renderHtml(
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
    ).toBe(
      '<figure class="figure" data-size="wide" data-float="right">' +
        `<img src="${SRC}" alt="A photo" width="1600" height="1067" loading="lazy"/>` +
        '<figcaption>A <em>caption</em></figcaption></figure>'
    )
  })

  it('renders no figcaption and no size attrs without a caption or measurement', () => {
    expect(renderHtml(doc(figure()))).toBe(
      '<figure class="figure" data-size="column" data-float="none">' +
        `<img src="${SRC}" alt="A photo" loading="lazy"/>` +
        '</figure>'
    )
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
