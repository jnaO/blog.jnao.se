import type { JSONContent } from '@tiptap/core'
import { renderToReactElement } from '@tiptap/static-renderer/pm/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { postExtensions } from '../extensions'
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
import { Video, videoId } from './video'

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

const VIDEO_SRC =
  'https://media.jnao.se/videos/santa-teresa/punka.mp4'
const POSTER = '/images/santa-teresa/punka.jpg'

const video = (
  attrs: {
    alt?: string
    size?: FigureSize
    float?: FigureFloat
    start?: number
    poster?: string
    width?: number
    height?: number
  } = {},
  ...caption: JSONContent[]
): JSONContent => ({
  type: 'video',
  attrs: {
    src: VIDEO_SRC,
    poster: POSTER,
    alt: 'A clip',
    size: 'column',
    float: 'none',
    start: 0,
    ...attrs
  },
  ...(caption.length > 0 ? { content: caption } : {})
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
      /^(?:<style[^>]*>.*?<\/style>)?<figure class="figure" data-size="wide" data-float="right">/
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
      /^(?:<style[^>]*>.*?<\/style>)?<figure class="figure" data-size="column" data-float="none">/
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

describe('video', () => {
  const plain = (json: JSONContent) =>
    renderToStaticMarkup(
      renderToReactElement({
        extensions: postExtensions,
        content: json
      })
    )

  describe.each(
    FIGURE_SIZES.flatMap((size) =>
      FIGURE_FLOATS.flatMap((float) =>
        [0, 58].map(
          (start) => [size, float, start] as const
        )
      )
    )
  )('size %s, float %s, start %s', (size, float, start) => {
    it('round-trips and omits defaults on the open line', () => {
      const markdown = expectRoundTrip(
        doc(video({ size, float, start }, text('Caption.')))
      )
      const words = [
        size === 'column' ? '' : ` ${size}`,
        float === 'none' ? '' : ` ${float}`,
        start === 0 ? '' : ' start=0:58'
      ].join('')
      expect(markdown).toBe(
        `:::video${words}\n${VIDEO_SRC}\n![A clip](${POSTER})\nCaption.\n:::`
      )
    })
  })

  it('round-trips without a caption', () => {
    expect(expectRoundTrip(doc(video()))).toBe(
      `:::video\n${VIDEO_SRC}\n![A clip](${POSTER})\n:::`
    )
  })

  it('round-trips a caption with marks and an alt with escapes', () => {
    const markdown = expectRoundTrip(
      doc(
        video(
          { alt: 'A [bracket] \\ slash' },
          text('Said '),
          text('softly', [{ type: 'italic' }]),
          text(' at '),
          text('home', [link('https://example.com/')])
        )
      )
    )
    expect(markdown).toContain(
      '![A [bracket\\] \\\\ slash]('
    )
  })

  it('round-trips a poster src in angle brackets', () => {
    const poster = '/images/santa-teresa/a b.jpg'
    expect(
      expectRoundTrip(doc(video({ poster })))
    ).toContain(`![A clip](<${poster}>)`)
  })

  it.each([
    ['start=58', 'start=0:58'],
    ['start=00:58', 'start=0:58'],
    ['start=1:02:03', 'start=1:02:03']
  ])('writes %s as %s', (word, written) => {
    const markdown = serializeMarkdown(
      parseMarkdown(
        `:::video ${word}\n${VIDEO_SRC}\n![A clip](${POSTER})\n:::`
      )
    )
    expect(markdown).toBe(
      `:::video ${written}\n${VIDEO_SRC}\n![A clip](${POSTER})\n:::`
    )
  })

  it('omits start=0:00', () => {
    expect(
      serializeMarkdown(
        parseMarkdown(
          `:::video start=0:00\n${VIDEO_SRC}\n![A clip](${POSTER})\n:::`
        )
      )
    ).toBe(
      `:::video\n${VIDEO_SRC}\n![A clip](${POSTER})\n:::`
    )
  })

  it('ignores unknown words and reads words in any order', () => {
    expect(
      parseMarkdown(
        `:::video huge start=0:58 full left\n${VIDEO_SRC}\n![A clip](${POSTER})\n:::`
      )
    ).toEqual(
      doc(video({ size: 'full', float: 'left', start: 58 }))
    )
  })

  it('starts directly after a paragraph line', () => {
    expect(
      parseMarkdown(
        `Before.\n:::video wide\n${VIDEO_SRC}\n![A clip](${POSTER})\n:::`
      )
    ).toEqual(
      doc(
        paragraph(text('Before.')),
        video({ size: 'wide' })
      )
    )
  })

  it('never writes width and height', () => {
    expect(
      serializeMarkdown(
        doc(video({ width: 1920, height: 1080 }))
      )
    ).toBe(
      `:::video\n${VIDEO_SRC}\n![A clip](${POSTER})\n:::`
    )
  })

  it.each([
    'http://media.jnao.se/videos/a/b.mp4',
    'https://example.com/videos/a/b.mp4',
    'https://media.jnao.se/videos/a/b.webm',
    'https://media.jnao.se/videos/a/B.mp4',
    '',
    '/videos/a/b.mp4'
  ])('refuses to write src %j', (src) => {
    expect(() =>
      serializeMarkdown(
        doc({
          ...video(),
          attrs: { ...video().attrs, src }
        })
      )
    ).toThrow(/video src/)
  })

  it.each(['', '/a<b.jpg', '/a\nb.jpg'])(
    'refuses to write poster %j',
    (poster) => {
      expect(() =>
        serializeMarkdown(doc(video({ poster })))
      ).toThrow(/image src/)
    }
  )

  it('refuses to write a caption with a line break', () => {
    expect(() =>
      serializeMarkdown(doc(video({}, text('One\ntwo'))))
    ).toThrow(/video caption/)
  })

  it('renders the figure and a video without controls', () => {
    const html = plain(
      doc(
        video(
          {
            size: 'wide',
            float: 'right',
            start: 67,
            width: 1920,
            height: 1080
          },
          text('A '),
          text('caption', [{ type: 'italic' }])
        )
      )
    )
    expect(html).toMatch(
      /^(?:<style[^>]*>.*?<\/style>)?<figure class="figure" data-size="wide" data-float="right" data-start="67">/
    )
    const attrs = attributes(html, 'video')
    expect(attrs).toMatchObject({
      src: VIDEO_SRC,
      poster: POSTER,
      'aria-label': 'A clip',
      width: '1920',
      height: '1080',
      preload: 'none'
    })
    expect(attrs).not.toHaveProperty('controls')
    expect(html).toMatch(
      /<figcaption>A <em>caption<\/em><\/figcaption><\/figure>$/
    )
  })

  it('renders no data-start at 0 and no figcaption without a caption', () => {
    const html = plain(doc(video()))
    expect(html).not.toContain('data-start')
    expect(html).not.toContain('<figcaption')
  })

  it('round-trips a link to a time in the video', () => {
    const json = doc(
      paragraph(
        text('At the river', [link('#video-punka@1:07')])
      )
    )
    expect(expectRoundTrip(json)).toBe(
      '[At the river](#video-punka@1:07)'
    )
    expect(
      renderToStaticMarkup(
        renderToReactElement({
          extensions: postExtensions,
          content: json
        })
      )
    ).toContain('href="#video-punka@1:07"')
  })

  it('rounds start to whole milliseconds, as it is written', () => {
    const read = (word: string) =>
      parseMarkdown(
        `:::video start=${word}\n${VIDEO_SRC}\n![A clip](${POSTER})\n:::`
      ).content?.[0].attrs?.start
    expect(read('0:00.0004')).toBe(0)
    expect(read('0:00.0006')).toBe(0.001)
    expect(
      expectRoundTrip(doc(video({ start: 0.001 })))
    ).toContain('start=0:00.001')
  })

  it('reads a video pasted from the site without its #t= fragment', () => {
    const rule = (
      Video.config.parseHTML as unknown as () => {
        getAttrs: (
          element: unknown
        ) => Record<string, unknown>
      }[]
    ).call({})[0]
    const published: Record<string, string> = {
      'data-start': '67.0004',
      'data-size': 'wide'
    }
    const element = {
      getAttribute: (name: string) =>
        published[name] ?? null,
      querySelector: () => ({
        getAttribute: (name: string) =>
          ({
            src: `${VIDEO_SRC}#t=67`,
            poster: POSTER,
            'aria-label': 'A clip'
          })[name] ?? null
      })
    }
    expect(rule.getAttrs(element)).toMatchObject({
      src: VIDEO_SRC,
      start: 67,
      size: 'wide'
    })
  })

  it.each(['Infinity', '1e400', '-5', 'x'])(
    'reads a pasted data-start of %s as 0',
    (value) => {
      const rule = (
        Video.config.parseHTML as unknown as () => {
          getAttrs: (
            element: unknown
          ) => Record<string, unknown>
        }[]
      ).call({})[0]
      const element = {
        getAttribute: (name: string) =>
          name === 'data-start' ? value : null,
        querySelector: () => ({
          getAttribute: (name: string) =>
            name === 'src' ? VIDEO_SRC : POSTER
        })
      }
      expect(rule.getAttrs(element)).toMatchObject({
        start: 0
      })
    }
  )

  it('derives the id from the file name', () => {
    expect(videoId(VIDEO_SRC)).toBe('video-punka')
  })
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
