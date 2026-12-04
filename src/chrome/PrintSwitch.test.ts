import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { attributes } from '@/posts/testing'
import { PrintSwitch } from './PrintSwitch'

describe('PrintSwitch', () => {
  it('renders a pressed "Newspaper print" button on the server', () => {
    expect(
      attributes(
        renderToStaticMarkup(createElement(PrintSwitch)),
        'button'
      )
    ).toMatchObject({
      type: 'button',
      'aria-pressed': 'true',
      'aria-label': 'Newspaper print',
      title: 'Newspaper print'
    })
  })
})
