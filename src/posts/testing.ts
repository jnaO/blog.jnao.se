import type { JSONContent } from '@tiptap/core'
import { renderToStaticMarkup } from 'react-dom/server'
import { renderPostBody } from './render'

export const text = (
  value: string,
  marks?: JSONContent['marks']
): JSONContent =>
  marks
    ? { type: 'text', text: value, marks }
    : { type: 'text', text: value }

export const paragraph = (
  ...content: JSONContent[]
): JSONContent => ({ type: 'paragraph', content })

export const doc = (
  ...content: JSONContent[]
): JSONContent => ({ type: 'doc', content })

export const link = (href: string) => ({
  type: 'link',
  attrs: { href, title: null }
})

export const renderHtml = (json: JSONContent) =>
  renderToStaticMarkup(renderPostBody(json))
