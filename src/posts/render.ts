import type { JSONContent } from '@tiptap/core'
import type { Node } from '@tiptap/pm/model'
import { renderToReactElement } from '@tiptap/static-renderer/pm/react'
import { createElement, type ReactNode } from 'react'
import { postExtensions } from './extensions'
import { PostFigure } from './PostFigure'

function FigureNode({
  node,
  children
}: {
  node: Node
  children?: ReactNode
}) {
  const { src, alt, size, float, width, height } =
    node.attrs
  return createElement(PostFigure, {
    src,
    alt,
    size,
    float,
    width: width ?? undefined,
    height: height ?? undefined,
    loading: 'lazy',
    caption: node.childCount > 0 ? children : undefined
  })
}

export const renderPostBody = (doc: JSONContent) =>
  renderToReactElement({
    extensions: postExtensions,
    content: doc,
    options: { nodeMapping: { figure: FigureNode } }
  })
