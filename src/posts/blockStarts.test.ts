import type { JSONContent } from '@tiptap/core'
import { describe, expect, it } from 'vitest'
import {
  parseMarkdown,
  serializeMarkdown
} from './markdown'
import { doc, paragraph, text } from './testing'

const roundTrip = (json: JSONContent) =>
  parseMarkdown(serializeMarkdown(json))

describe('paragraph text that would read back as another block', () => {
  it.each([
    ['# x', '\\# x'],
    ['### x', '\\### x'],
    ['#', '\\#'],
    ['- x', '\\- x'],
    ['+ x', '\\+ x'],
    ['* x', '\\* x'],
    ['1. x', '1\\. x'],
    ['1) x', '1\\) x'],
    ['> x', '&gt; x'],
    ['* * *', '\\* \\* \\*'],
    ['---', '\\---'],
    ['- - -', '\\- - -'],
    ['___', '\\_\\_\\_']
  ])(
    'writes %j as %j and reads it back as the same paragraph',
    (value, markdown) => {
      const json = doc(paragraph(text(value)))
      expect(serializeMarkdown(json)).toBe(markdown)
      expect(roundTrip(json)).toEqual(json)
    }
  )

  it('escapes the line after a hard break', () => {
    const json = doc(
      paragraph(
        text('First'),
        { type: 'hardBreak' },
        text('# second')
      )
    )
    expect(roundTrip(json)).toEqual(json)
  })

  it('escapes paragraphs inside list items and blockquotes', () => {
    const json = doc(
      {
        type: 'bulletList',
        content: [
          {
            type: 'listItem',
            content: [paragraph(text('# a'))]
          }
        ]
      },
      {
        type: 'blockquote',
        content: [paragraph(text('- b'))]
      }
    )
    expect(roundTrip(json)).toEqual(json)
  })

  it.each(['#tag', '-x', '1.5 metres', 'a - b'])(
    'leaves %j alone',
    (value) => {
      expect(
        serializeMarkdown(doc(paragraph(text(value))))
      ).toBe(value)
    }
  )
})
