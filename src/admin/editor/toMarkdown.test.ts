import { readFile } from 'node:fs/promises'
import path from 'node:path'
import type { JSONContent } from '@tiptap/core'
import { describe, expect, it } from 'vitest'
import { getPost } from '@/posts/loader'
import { parsePostFile } from '@/posts/postFile'
import { doc, paragraph, text } from '@/posts/testing'
import { toMarkdown } from './toMarkdown'

const empty: JSONContent = { type: 'paragraph' }
const sectionBreak: JSONContent = { type: 'sectionBreak' }
const footnotes: JSONContent = {
  type: 'footnotes',
  content: [
    {
      type: 'footnote',
      attrs: { label: '1', number: 1 },
      content: [text('Note.')]
    }
  ]
}
const withReference = paragraph(text('A'), {
  type: 'footnoteReference',
  attrs: { label: '1', number: 1 }
})

describe('toMarkdown', () => {
  it('writes the sample post body byte for byte', async () => {
    const post = await getPost('sample', {
      includeDrafts: true
    })
    if (!post) throw new Error('sample post did not load')
    const source = await readFile(
      path.join(
        process.cwd(),
        'content',
        'posts',
        'sample.md'
      ),
      'utf8'
    )
    expect(toMarkdown(post.doc)).toBe(
      parsePostFile(source, 'sample').markdown
    )
  })

  it('drops empty paragraphs between blocks', () => {
    expect(
      toMarkdown(
        doc(
          paragraph(text('a')),
          empty,
          empty,
          paragraph(text('b'))
        )
      )
    ).toBe('a\n\nb')
  })

  it('drops empty paragraphs before and after the content', () => {
    expect(
      toMarkdown(
        doc(
          empty,
          paragraph(text('a')),
          sectionBreak,
          empty
        )
      )
    ).toBe('a\n\n* * *')
  })

  it('drops an empty paragraph after footnotes', () => {
    expect(
      toMarkdown(doc(withReference, footnotes, empty))
    ).toBe('A[^1]\n\n[^1]: Note.')
  })

  it('writes an empty body for a doc of empty paragraphs', () => {
    expect(toMarkdown(doc(empty, empty))).toBe('')
    expect(toMarkdown({ type: 'doc' })).toBe('')
  })

  it('writes no note whose reference is gone', () => {
    const orphan = {
      type: 'footnote',
      attrs: { label: 'Gone', number: 2 },
      content: [text('Orphan.')]
    }
    expect(
      toMarkdown(
        doc(withReference, {
          ...footnotes,
          content: [...(footnotes.content ?? []), orphan]
        })
      )
    ).toBe('A[^1]\n\n[^1]: Note.')
  })

  it('writes no notes block when no note has a reference', () => {
    expect(
      toMarkdown(doc(paragraph(text('A')), footnotes))
    ).toBe('A')
  })
})
