import type { JSONContent } from '@tiptap/core'
import { renderToReactElement } from '@tiptap/static-renderer/pm/react'
import { postExtensions } from './extensions'

export const renderPostBody = (doc: JSONContent) =>
  renderToReactElement({
    extensions: postExtensions,
    content: doc
  })
