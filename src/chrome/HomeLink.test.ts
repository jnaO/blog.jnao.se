import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const pathname = vi.hoisted(() => ({ value: '/' }))
vi.mock('next/navigation', () => ({
  usePathname: () => pathname.value
}))

const { HomeLink } = await import('./HomeLink')

describe('HomeLink', () => {
  it('marks the link as the current page on the front page', () => {
    pathname.value = '/'
    expect(
      renderToStaticMarkup(createElement(HomeLink))
    ).toContain('aria-current="page"')
  })

  it('has no current-page marker elsewhere', () => {
    pathname.value = '/sample'
    expect(
      renderToStaticMarkup(createElement(HomeLink))
    ).not.toContain('aria-current')
  })
})
