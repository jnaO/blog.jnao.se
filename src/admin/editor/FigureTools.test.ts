import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type {
  FigureFloat,
  FigureSize
} from '@/posts/nodes/figure'
import { FigureTools } from './FigureTools'

const render = (size: FigureSize, float: FigureFloat) =>
  renderToStaticMarkup(
    createElement(FigureTools, {
      size,
      float,
      alt: 'A photo',
      onChange: () => undefined,
      onRemove: () => undefined
    })
  )

const pressed = (html: string) =>
  [
    ...html.matchAll(
      /<button[^>]*aria-pressed="(true|false)"[^>]*>([^<]+)</g
    )
  ].map(
    ([, on, label]) => `${label}${on === 'true' ? '*' : ''}`
  )

describe('FigureTools', () => {
  it('is a toolbar named Figure', () => {
    expect(render('column', 'none')).toMatch(
      /^<div[^>]*role="toolbar"[^>]*aria-label="Figure"/
    )
  })

  it('offers every size and float, pressing the current ones', () => {
    expect(pressed(render('wide', 'left'))).toEqual([
      'Column',
      'Wide*',
      'Full',
      'No float',
      'Float left*',
      'Float right'
    ])
  })

  it('offers no float for a full figure', () => {
    expect(pressed(render('full', 'none'))).toEqual([
      'Column',
      'Wide',
      'Full*'
    ])
  })

  it('has the alt text field and Remove', () => {
    const html = render('column', 'none')
    expect(html).toMatch(
      /<input[^>]*aria-label="Alt text"[^>]*value="A photo"/
    )
    expect(html).toMatch(/<button[^>]*>Remove<\/button>/)
  })
})
