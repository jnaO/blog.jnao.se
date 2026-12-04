import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { attributes } from '@/posts/testing'
import { PrintedImage } from './PrintedImage'

const render = (alt: string) =>
  renderToStaticMarkup(
    createElement(PrintedImage, {
      src: '/images/sample/photo.jpg',
      alt,
      loading: 'lazy'
    })
  )

describe('PrintedImage', () => {
  it('is an unpressed button named after the alt text, around the print', () => {
    const html = render('A photo')
    expect(attributes(html, 'button')).toMatchObject({
      type: 'button',
      'aria-pressed': 'false',
      'aria-label': 'Show without print: A photo'
    })
    expect(html).toMatch(
      /^<button [^>]*><span [^>]*><img [^>]*\/><canvas [^>]*><\/canvas><\/span><\/button>$/
    )
  })

  it('is named "Show without print" without alt text', () => {
    expect(attributes(render(''), 'button')).toMatchObject({
      'aria-label': 'Show without print'
    })
  })
})
