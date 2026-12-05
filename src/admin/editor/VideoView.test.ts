import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { attributes } from '@/posts/testing'
import { CAPTION_PLACEHOLDER } from './FigureView'
import { VideoView } from './VideoView'

const render = (childCount: number, selected = false) =>
  renderToStaticMarkup(
    createElement(VideoView, {
      node: {
        childCount,
        attrs: {
          src: 'https://media.jnao.se/videos/p/a.mp4',
          poster: '/a.jpg',
          alt: 'A clip',
          width: 1920,
          height: 1080
        }
      },
      selected,
      selectionInside: false
    } as never)
  )

describe('VideoView', () => {
  it('renders the video without controls, then an editable figcaption', () => {
    const html = render(1)
    const video = attributes(html, 'video')
    expect(video).toMatchObject({
      poster: '/a.jpg',
      width: '1920',
      height: '1080',
      preload: 'none'
    })
    expect(video).not.toHaveProperty('controls')
    expect(html).toContain('<figcaption')
    expect(html).not.toContain('contenteditable="true"')
  })

  it('renders the figcaption with its placeholder when the caption is empty', () => {
    const html = render(0)
    expect(attributes(html, 'figcaption')).toMatchObject({
      'data-placeholder': CAPTION_PLACEHOLDER,
      'data-caption-empty': 'true'
    })
  })
})
