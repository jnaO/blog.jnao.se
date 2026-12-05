'use client'

import type { JSONContent } from '@tiptap/core'
import { EditorContent, useEditor } from '@tiptap/react'
import { useState } from 'react'
import { formatPostDate } from '@/posts/date'
import { PostFigure } from '@/posts/PostFigure'
import type { PostMeta } from '@/posts/postFile'
import styles from './Editor.module.scss'
import { EditorBar } from './EditorBar'
import { editorExtensions } from './editorExtensions'
import { useSave } from './useSave'

const SCROLL_MARGIN = {
  top: 64,
  bottom: 96,
  left: 0,
  right: 0
}

type Props = {
  slug: string
  meta: PostMeta
  doc: JSONContent
}

// The post page's markup (src/app/[slug]/page.tsx) with the body as a Tiptap editor.
export function PostEditor({
  slug,
  meta: initialMeta,
  doc
}: Props) {
  const [meta] = useState(initialMeta)
  const editor = useEditor({
    extensions: editorExtensions,
    // ProseMirror rejects a doc with no children.
    content: doc.content?.length ? doc : undefined,
    immediatelyRender: false,
    editorProps: {
      attributes: { class: 'post-body' },
      // Pixels kept between the caret and the viewport edges, which the masthead and the editor bar cover.
      scrollMargin: SCROLL_MARGIN,
      scrollThreshold: SCROLL_MARGIN
    }
  })
  const { dirty, status, save } = useSave(
    slug,
    editor,
    meta
  )
  const { image } = meta

  return (
    <main className={styles.editor}>
      <article className="post" lang={meta.lang}>
        <header>
          <h1>{meta.title}</h1>
          {meta.standfirst && (
            <p className="standfirst">{meta.standfirst}</p>
          )}
          <time className="dateline" dateTime={meta.date}>
            {formatPostDate(meta.date, meta.lang)}
          </time>
        </header>
        {image && (
          <PostFigure
            lead
            printIn
            src={image.src}
            alt={image.alt}
            width={image.width}
            height={image.height}
            fetchPriority="high"
            caption={image.caption}
          />
        )}
        <EditorContent editor={editor} />
      </article>
      <EditorBar
        status={status}
        dirty={dirty}
        onSave={save}
      />
    </main>
  )
}
