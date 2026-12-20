import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LightboxProvider } from '@/lightbox/LightboxProvider'
import { PostVideo } from './PostVideo'
import { attributes } from './testing'

const SRC = 'https://media.jnao.se/videos/p/punka.mp4'
const POSTER = '/images/p/punka.jpg'

const render = (
  props: Partial<Parameters<typeof PostVideo>[0]> = {}
) =>
  renderToStaticMarkup(
    createElement(PostVideo, {
      src: SRC,
      poster: POSTER,
      width: 1920,
      height: 1080,
      ...props
    })
  )

describe('PostVideo', () => {
  it('renders a figure with the video id, size and float', () => {
    expect(render({ size: 'full', float: 'left' })).toMatch(
      /^<figure class="figure" id="video-punka" data-size="full" data-float="left">/
    )
  })

  it('defaults to a column figure with no float', () => {
    expect(render()).toMatch(
      /^<figure class="figure" id="video-punka" data-size="column" data-float="none">/
    )
  })

  it('renders a video with controls, no preload, the poster and the size', () => {
    const attrs = attributes(render(), 'video')
    expect(attrs).toMatchObject({
      src: SRC,
      poster: POSTER,
      width: '1920',
      height: '1080',
      controls: '',
      preload: 'none',
      playsinline: ''
    })
  })

  it('renders no print on the server: no button or canvas, controls kept', () => {
    const html = render()
    expect(html).not.toContain('<button')
    expect(html).not.toContain('<canvas')
    expect(attributes(html, 'video')).toMatchObject({
      controls: ''
    })
  })

  it('adds data-start and #t= from a start above 0', () => {
    const html = render({ start: 67 })
    expect(attributes(html, 'figure')).toMatchObject({
      'data-start': '67'
    })
    expect(attributes(html, 'video').src).toBe(
      `${SRC}#t=67`
    )
  })

  it('has no data-start, #t= or aria-label without a start or an alt', () => {
    const html = render()
    expect(attributes(html, 'figure')).not.toHaveProperty(
      'data-start'
    )
    expect(attributes(html, 'video').src).toBe(SRC)
    expect(attributes(html, 'video')).not.toHaveProperty(
      'aria-label'
    )
  })

  it('names the video from the alt', () => {
    expect(
      attributes(render({ alt: 'A clip' }), 'video')
    ).toMatchObject({ 'aria-label': 'A clip' })
  })

  it('renders a figcaption only with a caption', () => {
    expect(render()).not.toContain('<figcaption')
    expect(render({ caption: 'Words' })).toMatch(
      /<\/video><\/div><figcaption>Words<\/figcaption><\/figure>$/
    )
  })

  it('wraps the video in a frame and renders no play mark on the server', () => {
    const html = render({ alt: 'A clip' })
    expect(html).toMatch(
      /^<figure[^>]*><div class="[^"]*"><video /
    )
    expect(html).not.toContain('<button')
  })
})

describe('PostVideo under a LightboxProvider', () => {
  const inProvider = (alt?: string) =>
    renderToStaticMarkup(
      createElement(
        LightboxProvider,
        null,
        createElement(PostVideo, {
          src: SRC,
          poster: POSTER,
          width: 1920,
          height: 1080,
          alt,
          caption: 'Words'
        })
      )
    )

  it('renders an "Open video" corner button inside the frame', () => {
    const html = inProvider('A clip')
    expect(attributes(html, 'button')).toMatchObject({
      type: 'button',
      'aria-label': 'Open video: A clip',
      'data-expand': ''
    })
    expect(html).toMatch(
      /<div class="[^"]*frame[^"]*"><video [^>]*><\/video><button /
    )
  })

  it('names it "Open video" without alt text', () => {
    expect(
      attributes(inProvider(), 'button')
    ).toMatchObject({
      'aria-label': 'Open video'
    })
  })

  it('renders no corner button with no provider', () => {
    expect(render()).not.toContain('data-expand')
  })
})
