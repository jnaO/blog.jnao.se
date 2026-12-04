import { describe, expect, it } from 'vitest'
import robots from './robots'

describe('robots', () => {
  it('allows everything, signals content use and points at the sitemap', () => {
    expect(robots()).toStrictEqual({
      rules: {
        userAgent: '*',
        allow: '/',
        other: {
          'Content-Signal':
            'ai-train=no, search=yes, ai-input=yes'
        }
      },
      sitemap: 'https://blog.jnao.se/sitemap.xml'
    })
  })
})
