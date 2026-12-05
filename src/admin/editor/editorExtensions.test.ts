import { getSchema } from '@tiptap/core'
import type { Schema } from '@tiptap/pm/model'
import { describe, expect, it } from 'vitest'
import { postExtensions } from '@/posts/extensions'
import { editorExtensions } from './editorExtensions'

const shape = (schema: Schema) => ({
  nodes: Object.fromEntries(
    Object.entries(schema.nodes).map(([name, type]) => [
      name,
      {
        content: type.spec.content,
        marks: type.spec.marks,
        group: type.spec.group,
        inline: type.spec.inline,
        atom: type.spec.atom,
        attrs: Object.keys(type.spec.attrs ?? {})
      }
    ])
  ),
  marks: Object.keys(schema.marks)
})

describe('editorExtensions', () => {
  it('has the schema posts are parsed and rendered with', () => {
    expect(shape(getSchema(editorExtensions))).toEqual(
      shape(getSchema(postExtensions))
    )
  })

  it('runs the block guard ahead of every other extension', () => {
    const guard = editorExtensions.find(
      (extension) => extension.name === 'blockGuard'
    )
    expect(guard).toBeDefined()
    const priority = (extension: {
      config: { priority?: number }
    }) => extension.config.priority ?? 100
    for (const extension of editorExtensions) {
      if (extension !== guard) {
        expect(priority(guard as never)).toBeGreaterThan(
          priority(extension as never)
        )
      }
    }
  })
})
