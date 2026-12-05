'use client'

import type { Editor } from '@tiptap/core'
import { useEditorState } from '@tiptap/react'
import { insideBlock } from './blockCommands'
import styles from './Editor.module.scss'
import { keepEditorFocus } from './FormatTools'
import { insertFootnote } from './footnoteRules'

// Textblocks whose content cannot hold a footnote reference.
const NO_REFERENCES_IN = [
  'figure',
  'video',
  'pullQuote',
  'footnote'
]

export function FootnoteButton({
  editor
}: {
  editor: Editor | null
}) {
  const can = useEditorState({
    editor,
    selector: ({ editor }) =>
      editor !== null &&
      !editor.isActive('link') &&
      !insideBlock(editor, NO_REFERENCES_IN) &&
      insertFootnote(editor.state)
  })
  return (
    <button
      type="button"
      className={styles.button}
      title="Footnote"
      disabled={!can}
      onMouseDown={keepEditorFocus}
      onClick={() => {
        if (!editor) return
        insertFootnote(editor.state, editor.view.dispatch)
        editor.view.focus()
      }}
    >
      Footnote
    </button>
  )
}
