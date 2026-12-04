import { readFile } from 'node:fs/promises'
import path from 'node:path'
import type { JSONContent } from '@tiptap/core'
import { describe, expect, it } from 'vitest'
import { getPost } from './loader'
import { serializeMarkdown } from './markdown'
import { FIGURE_SIZES } from './nodes/figure'
import { serializePostFile } from './postFile'

const SAMPLE = path.join(
  process.cwd(),
  'content',
  'posts',
  'sample.md'
)

const walk = (node: JSONContent): JSONContent[] => [
  node,
  ...(node.content ?? []).flatMap(walk)
]

const load = async () => {
  const post = await getPost('sample', {
    includeDrafts: true
  })
  if (!post) throw new Error('sample post did not load')
  return post
}

describe('content/posts/sample.md', () => {
  it('is a draft', async () => {
    expect((await load()).meta.draft).toBe(true)
  })

  it('is written in canonical form', async () => {
    const post = await load()
    expect(
      serializePostFile(
        post.meta,
        serializeMarkdown(post.doc)
      )
    ).toBe(await readFile(SAMPLE, 'utf8'))
  })

  it('uses every block type, size and float', async () => {
    const nodes = walk((await load()).doc)
    const types = new Set(nodes.map((node) => node.type))
    const marks = new Set(
      nodes.flatMap((node) =>
        (node.marks ?? []).map((mark) => mark.type)
      )
    )
    const figures = nodes.filter(
      (node) => node.type === 'figure'
    )
    expect([...types]).toEqual(
      expect.arrayContaining([
        'paragraph',
        'heading',
        'blockquote',
        'bulletList',
        'orderedList',
        'hardBreak',
        'figure',
        'pullQuote',
        'sectionBreak',
        'footnoteReference',
        'footnotes',
        'footnote'
      ])
    )
    expect(
      new Set(
        nodes
          .filter((node) => node.type === 'heading')
          .map((node) => node.attrs?.level)
      )
    ).toEqual(new Set([2, 3]))
    expect([...marks].sort()).toEqual([
      'bold',
      'code',
      'italic',
      'link'
    ])
    expect(
      new Set(figures.map((node) => node.attrs?.size))
    ).toEqual(new Set(FIGURE_SIZES))
    expect(
      new Set(figures.map((node) => node.attrs?.float))
    ).toEqual(new Set(['none', 'left', 'right']))
    expect(
      new Set(
        figures
          .filter((node) => node.attrs?.float !== 'none')
          .map((node) => node.attrs?.size)
      )
    ).toEqual(new Set(['column', 'wide', 'full']))
    expect(
      figures.some((node) =>
        walk(node).some((child) =>
          child.text?.includes('"')
        )
      )
    ).toBe(true)
  })
})
