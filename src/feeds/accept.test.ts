import { describe, expect, it } from 'vitest'
import { prefersMarkdown } from './accept'

describe('prefersMarkdown', () => {
  it.each([
    ['text/markdown'],
    ['text/markdown, text/html'],
    ['text/markdown, */*'],
    ['text/html;q=0.5, text/markdown'],
    ['text/markdown;q=0.9, text/html;q=0.1'],
    ['TEXT/MARKDOWN']
  ])('prefers Markdown for %s', (accept) => {
    expect(prefersMarkdown(accept)).toBe(true)
  })

  it.each([
    [null],
    [''],
    ['*/*'],
    ['text/*'],
    ['text/html'],
    ['text/html, text/markdown'],
    ['text/html, text/markdown;q=0.1'],
    ['text/markdown;q=0, text/html'],
    ['text/markdown;q=0'],
    ['text/html;q=0.8, text/markdown;q=0.5'],
    ['text/html;q=0.5, text/markdown;q=0.5, */*;q=0.1'],
    ['application/json']
  ])('does not prefer Markdown for %s', (accept) => {
    expect(prefersMarkdown(accept)).toBe(false)
  })
})
