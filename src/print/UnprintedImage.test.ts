import { NewspaperImage } from 'newspaper-image'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { attributes } from '@/posts/testing'
import settings from './settings.json'
import { UnprintedImage } from './UnprintedImage'

const IMAGE = {
  src: '/images/sample/photo.jpg',
  alt: 'A photo',
  width: 1600,
  height: 1067,
  loading: 'lazy',
  fetchPriority: 'high'
} as const

const PAPER = /<span aria-hidden="true"[^>]*><\/span>/
const CANVAS = /<canvas[^>]*><\/canvas>/

describe('UnprintedImage', () => {
  it('mirrors NewspaperImage without its canvas, under a paper layer', () => {
    const printed = renderToStaticMarkup(
      createElement(NewspaperImage, {
        ...IMAGE,
        settings,
        style: { display: 'block' }
      })
    )
    const unprinted = renderToStaticMarkup(
      createElement(UnprintedImage, { ...IMAGE, paper: 1 })
    )
    expect(printed).toMatch(CANVAS)
    expect(unprinted).not.toContain('<canvas')
    expect(unprinted).toMatch(PAPER)
    expect(unprinted.replace(PAPER, '')).toBe(
      printed.replace(CANVAS, '')
    )
  })

  it('lays the paper over the image in the paper colour', () => {
    const html = renderToStaticMarkup(
      createElement(UnprintedImage, {
        ...IMAGE,
        paper: 0.25
      })
    )
    const layer = html.slice(
      html.indexOf('<span aria-hidden')
    )
    expect(attributes(html, 'span').style).toContain(
      'position:relative'
    )
    expect(attributes(layer, 'span').style).toContain(
      `background-color:${settings.paper}`
    )
    expect(html).toContain('opacity:0.25')
    expect(html).toContain('inset:0')
  })
})
