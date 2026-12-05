import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({
  usePathname: () => '/'
}))

const { Masthead } = await import('./Masthead')

const html = () =>
  renderToStaticMarkup(createElement(Masthead))

describe('Masthead', () => {
  it('ends with the jnao.se link, after the theme switch, print switch and RSS', () => {
    const markup = html()
    const at = (needle: string) => markup.indexOf(needle)
    const order = [
      at('aria-label="Colour theme"'),
      at('aria-label="Newspaper print"'),
      at('aria-label="RSS feed"'),
      at('aria-label="jnao.se"')
    ]
    expect(order.every((i) => i >= 0)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
  })

  it('names the jnao.se link and hides its mark from assistive tech', () => {
    const link = html().match(
      /<a [^>]*aria-label="jnao\.se"[^>]*>.*?<\/a>/
    )
    expect(link).not.toBeNull()
    expect(link![0]).toMatch(/<svg [^>]*aria-hidden="true"/)
    expect(link![0]).not.toContain('>jnao.se<')
  })

  it('keeps unique, prefixed gradient ids', () => {
    const ids = [
      ...html().matchAll(/<linearGradient id="([^"]+)"/g)
    ].map((m) => m[1])
    expect(ids).toHaveLength(4)
    expect(new Set(ids).size).toBe(4)
    expect(
      ids.every((id) => id.startsWith('jnao-mark-'))
    ).toBe(true)
  })
})
