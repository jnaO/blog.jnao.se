import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { attributes } from '@/posts/testing'
import {
  CAPTION_PLACEHOLDER,
  PRINT_ATTRIBUTE
} from './FigureView'
import { posterPreview } from './posterPreview'
import { posterVersions } from './posterVersions'
import { VideoView } from './VideoView'

const render = (
  childCount: number,
  selected = false,
  extra: Record<string, unknown> = {}
) =>
  renderToStaticMarkup(
    createElement(VideoView, {
      node: {
        childCount,
        attrs: {
          src: 'https://media.jnao.se/videos/p/a.mp4',
          poster: '/a.jpg',
          alt: 'A clip',
          width: 1920,
          height: 1080,
          ...extra
        }
      },
      selected,
      selectionInside: false
    } as never)
  )

describe('VideoView', () => {
  it('renders the printed poster in a print block, then an editable figcaption', () => {
    const html = render(1)
    expect(html).not.toContain('<video')
    expect(html).toMatch(
      new RegExp(
        `<div contenteditable="false"[^>]* ${PRINT_ATTRIBUTE}=""`,
        'i'
      )
    )
    expect(attributes(html, 'img')).toMatchObject({
      src: '/a.jpg',
      alt: 'A clip',
      width: '1920',
      height: '1080',
      loading: 'lazy'
    })
    expect(html).toContain('aria-pressed')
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

  it('shows a replaced poster with its display version', () => {
    posterVersions.bump('/a.jpg')
    const html = render(1)
    expect(attributes(html, 'img').src).toMatch(
      /^\/a\.jpg\?v=\d+$/
    )
  })

  it('shows how to give a video without a poster one, and no print', () => {
    const html = render(1, false, {
      poster: null,
      width: null,
      height: null
    })
    expect(html).not.toContain('<img')
    expect(html).toContain(
      'This video has no poster. Type a poster time in the bar, then choose Set poster.'
    )
    expect(html).toContain('<figcaption')
  })

  it('shows no preview video while no poster time is typed', () => {
    expect(render(1)).not.toContain('<video')
  })

  it('loads a muted copy of the published video for the typed poster time, hidden and unlabelled until it seeks there', () => {
    posterPreview.set(
      'https://media.jnao.se/videos/p/a.mp4',
      72
    )
    try {
      const html = render(1)
      expect(attributes(html, 'video')).toMatchObject({
        src: 'https://media.jnao.se/videos/p/a.mp4',
        preload: 'auto',
        'aria-hidden': 'true'
      })
      expect(html).toMatch(/<video[^>]* muted=""/)
      expect(attributes(html, 'video')).not.toHaveProperty(
        'data-ready'
      )
      expect(html).not.toContain('Preview at')
    } finally {
      posterPreview.set(
        'https://media.jnao.se/videos/p/a.mp4',
        undefined
      )
    }
  })
})
