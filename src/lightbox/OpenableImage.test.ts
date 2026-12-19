import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { attributes } from '@/posts/testing'
import { PrintedImage } from '@/print/PrintedImage'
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

  it('is an "Open image" action button with the centre band under a provider', () => {
    const html = inProvider()
    const button = attributes(html, 'button')
    expect(button['aria-label']).toBe('Open image: A photo')
    expect(button).not.toHaveProperty('aria-pressed')
    expect(html).toMatch(
      /<\/button><span aria-hidden="true" class="[^"]+"><\/span>/
    )
  })

  it('is named "Open image" without alt text', () => {
    expect(
      attributes(inProvider(''), 'button')
    ).toMatchObject({
      'aria-label': 'Open image'
    })
  })

  it('renders neither its caption nor a dialog until opened', () => {
    const html = inProvider()
    expect(html).not.toContain('Words')
    expect(html).not.toContain('<dialog')
  })
})
