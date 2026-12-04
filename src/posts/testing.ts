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

// The attributes of the first <tag> in html: names lower-cased,
// values as written.
export const attributes = (html: string, tag: string) => {
  const open = new RegExp(`<${tag}(\\s[^>]*)?/?>`).exec(
    html
  )
  if (!open) throw new Error(`No <${tag}> in ${html}`)
  return Object.fromEntries(
    [
      ...(open[1] ?? '').matchAll(
        /([\w-]+)(?:="([^"]*)")?/g
      )
    ].map(([, name, value]) => [
      name.toLowerCase(),
      value ?? ''
    ])
  )
}
