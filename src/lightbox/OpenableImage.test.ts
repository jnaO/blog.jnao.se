import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { attributes } from '@/posts/testing'
import { PrintedImage } from '@/print/PrintedImage'
import { expandLabel } from './ExpandButton'
import { LightboxProvider } from './LightboxProvider'
import { OpenableImage } from './OpenableImage'

const IMAGE = {
  src: '/images/sample/photo.jpg',
  alt: 'A photo',
  width: 1600,
  height: 1067
}

const caption = createElement('em', null, 'Words')

const inProvider = (alt = IMAGE.alt) =>
  renderToStaticMarkup(
    createElement(
      LightboxProvider,
      null,
      createElement(OpenableImage, {
        ...IMAGE,
        alt,
        caption
      })
    )
  )

const buttons = (html: string) =>
  [...html.matchAll(/<button [^>]*>/g)].map((match) =>
    attributes(match[0], 'button')
  )

describe('expandLabel', () => {
  it('names the image or video, with or without alt text', () => {
    expect(expandLabel('image', 'A photo')).toBe(
      'Open image: A photo'
    )
    expect(expandLabel('image', '')).toBe('Open image')
    expect(expandLabel('video', 'A clip')).toBe(
      'Open video: A clip'
    )
    expect(expandLabel('video', undefined)).toBe(
      'Open video'
    )
  })
})

describe('OpenableImage', () => {
  it('renders a plain PrintedImage, without its caption, with no provider', () => {
    expect(
      renderToStaticMarkup(
        createElement(OpenableImage, { ...IMAGE, caption })
      )
    ).toBe(
      renderToStaticMarkup(
        createElement(PrintedImage, IMAGE)
      )
    )
  })

  it('puts the expand button first, before the untouched print toggle', () => {
    const [expand, print] = buttons(inProvider())
    expect(expand).toMatchObject({
      type: 'button',
      'aria-label': 'Open image: A photo',
      'data-expand': ''
    })
    expect(expand).not.toHaveProperty('aria-pressed')
    expect(print).toMatchObject({
      'aria-pressed': 'false',
      'aria-label': 'Show without print: A photo'
    })
  })

  it('names the expand button "Open image" without alt text', () => {
    expect(buttons(inProvider(''))[0]).toMatchObject({
      'aria-label': 'Open image'
    })
  })

  it('renders neither its caption nor a dialog until opened', () => {
    const html = inProvider()
    expect(html).not.toContain('Words')
    expect(html).not.toContain('<dialog')
  })
})
