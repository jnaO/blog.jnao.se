import { describe, expect, it } from 'vitest'
import { escapeMarkdown } from './markdownText'

describe('escapeMarkdown', () => {
  it('backslash-escapes link and emphasis syntax', () => {
    expect(
      escapeMarkdown('a [b](c) \\ *d* _e_ `f` <g>')
    ).toBe(
      'a \\[b\\]\\(c\\) \\\\ \\*d\\* \\_e\\_ \\`f\\` \\<g\\>'
    )
  })

  it('leaves plain text alone', () => {
    expect(escapeMarkdown('Plain, text: 1.')).toBe(
      'Plain, text: 1.'
    )
  })
})
