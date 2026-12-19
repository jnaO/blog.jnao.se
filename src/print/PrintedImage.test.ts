import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { attributes } from '@/posts/testing'
import {
  buttonAttributes,
  PrintedImage
} from './PrintedImage'

const render = (alt: string, children?: ReactNode) =>
  renderToStaticMarkup(
    createElement(
      PrintedImage,
      {
        src: '/images/sample/photo.jpg',
        alt,
        loading: 'lazy'
      },
      children
    )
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
      /^(?:<style[^>]*>.*?<\/style>)?<span class="[^"]*"><button [^>]*><span [^>]*><img [^>]*\/><canvas [^>]*><\/canvas><\/span><\/button><\/span>$/
    )
  })

  it('renders no print-fading mark on the server', () => {
    expect(
      attributes(render('A photo'), 'button')
    ).not.toHaveProperty('data-print-fading')
  })

  it('covers the canvas with paper, except when forced clean', () => {
    const cover = (clean?: boolean) =>
      attributes(
        renderToStaticMarkup(
          createElement(PrintedImage, {
            src: '/images/sample/photo.jpg',
            alt: 'A photo',
            clean
          })
        ),
        'canvas'
      ).style
    expect(cover()).toContain('newspaper-image-cover')
    expect(cover(true)).not.toContain(
      'newspaper-image-cover'
    )
  })

  it('renders children inside the root, before the button', () => {
    const html = render(
      'A photo',
      createElement('i', { id: 'overlay' })
    )
    expect(html).toMatch(
      /^(?:<style[^>]*>.*?<\/style>)?<span [^>]*><i id="overlay"><\/i><button /
    )
  })

  it('is named "Show without print" without alt text', () => {
    expect(attributes(render(''), 'button')).toMatchObject({
      'aria-label': 'Show without print'
    })
  })
})

const renderWith = (props: object) =>
  renderToStaticMarkup(
    createElement(PrintedImage, {
      src: '/images/sample/photo.jpg',
      alt: 'A photo',
      ...props
    })
  )

describe('PrintedImage with scrollReveal', () => {
  it('renders an aria-hidden sentinel after the button, inside the root', () => {
    expect(renderWith({ scrollReveal: true })).toMatch(
      /<\/button><span aria-hidden="true" class="[^"]+"><\/span><\/span>$/
    )
  })

  it('renders no sentinel without it', () => {
    expect(renderWith({})).toMatch(/<\/button><\/span>$/)
  })
})

describe('PrintedImage with an action', () => {
  const action = {
    label: 'Open image: A photo',
    run: () => undefined
  }

  it('is a button named by the action, with no pressed state', () => {
    const button = attributes(
      renderWith({ action }),
      'button'
    )
    expect(button).toMatchObject({
      type: 'button',
      'aria-label': 'Open image: A photo'
    })
    expect(button).not.toHaveProperty('aria-pressed')
    expect(button).not.toHaveProperty('disabled')
  })
})

describe('buttonAttributes', () => {
  const action = {
    label: 'Play video',
    run: () => undefined
  }

  it('is a disabled toggle while print is off', () => {
    expect(
      buttonAttributes({
        alt: 'A',
        kept: true,
        printOff: true
      })
    ).toEqual({
      disabled: true,
      'aria-pressed': true,
      'aria-label': 'Show without print: A'
    })
  })

  it('stays enabled with an action while print is off', () => {
    expect(
      buttonAttributes({
        alt: 'A',
        kept: true,
        printOff: true,
        action
      })
    ).toEqual({
      disabled: false,
      'aria-pressed': undefined,
      'aria-label': 'Play video'
    })
  })
})
