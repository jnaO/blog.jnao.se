import { NextRequest } from 'next/server'
import { describe, expect, it } from 'vitest'
import { SLUG_SOURCE } from './posts/postFile'
import { config, proxy } from './proxy'

const request = (path: string, accept?: string) =>
  new NextRequest(`https://blog.jnao.se${path}`, {
    headers: accept ? { accept } : {}
  })

describe('proxy', () => {
  it('matches / and slug-shaped paths with the slug pattern', () => {
    expect(config.matcher).toStrictEqual([
      '/',
      `/:slug(${SLUG_SOURCE})`
    ])
  })

  it('rewrites a Markdown request to the index.md route', () => {
    const response = proxy(
      request('/a-post', 'text/markdown')
    )
    expect(
      response.headers.get('x-middleware-rewrite')
    ).toBe('https://blog.jnao.se/a-post/index.md')
  })

  it('passes a request that prefers HTML through', () => {
    const response = proxy(
      request('/a-post', 'text/html, text/markdown;q=0.1')
    )
    expect(
      response.headers.get('x-middleware-rewrite')
    ).toBeNull()
    expect(response.headers.get('x-middleware-next')).toBe(
      '1'
    )
  })
})
