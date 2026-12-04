import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PostFigure } from './PostFigure'
import { attributes } from './testing'

const SRC = '/images/sample/photo.jpg'

const render = (
  props: Partial<Parameters<typeof PostFigure>[0]> = {}
) =>
  renderToStaticMarkup(
    createElement(PostFigure, {
      src: SRC,
      alt: 'A photo',
      width: 1600,
      height: 1067,
      ...props
    })
  )

describe('PostFigure', () => {
  it('renders a lead as figure.figure.lead[data-size="wide"] with no float', () => {
    const html = render({ lead: true, caption: 'Words' })
    expect(html).toMatch(
      /<figure class="figure lead" data-size="wide">/
    )
    expect(html).toMatch(
      /<figcaption>Words<\/figcaption><\/figure>$/
    )
  })

  it('renders a body figure with its size and float', () => {
    expect(render({ size: 'full', float: 'left' })).toMatch(
      /<figure class="figure" data-size="full" data-float="left">/
    )
  })

  it('passes the image attributes to the <img>', () => {
    const img = attributes(
      render({ fetchPriority: 'high' }),
      'img'
    )
    expect(img).toMatchObject({
      src: SRC,
      alt: 'A photo',
      width: '1600',
      height: '1067',
      fetchpriority: 'high'
    })
    expect(img).not.toHaveProperty('loading')
  })

  it('covers the canvas with paper only when it prints in', () => {
    expect(
      attributes(render({ printIn: true }), 'canvas').style
    ).toContain('newspaper-image-cover')
    expect(
      attributes(render(), 'canvas').style
    ).not.toContain('newspaper-image-cover')
  })

  it('renders no figcaption without a caption', () => {
    expect(render()).not.toContain('<figcaption')
  })
})
