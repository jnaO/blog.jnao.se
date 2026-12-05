'use client'

import type { Editor } from '@tiptap/core'
import { useEditorState } from '@tiptap/react'
import {
  type MouseEvent,
  useEffect,
  useRef,
  useState
} from 'react'
import {
  canPullQuote,
  FIXED_BLOCKS,
  insertSectionBreak,
  insideBlock
} from './blockCommands'
import { ALLOW_BLOCK_CHANGE } from './blockGuard'
import styles from './Editor.module.scss'

type Control = {
  name: string
  label: string
  text: string
  shortcut?: string
  toggle: boolean
  active: (editor: Editor) => boolean
  can: (editor: Editor) => boolean
  run: (editor: Editor) => void
}

// Textblocks a block node inserted at the caret would split.
const NO_INSERT_IN = [
  'figure',
  'video',
  'pullQuote',
  'footnote'
]

const blockControl = (editor: Editor, can: boolean) =>
  can && !insideBlock(editor, FIXED_BLOCKS)

const CONTROLS: Control[] = [
  {
    name: 'bold',
    label: 'Bold',
    text: 'B',
    shortcut: '⌘B',
    toggle: true,
    active: (editor) => editor.isActive('bold'),
    can: (editor) => editor.can().toggleBold(),
    run: (editor) =>
      editor.chain().focus().toggleBold().run()
  },
  {
    name: 'italic',
    label: 'Italic',
    text: 'I',
    shortcut: '⌘I',
    toggle: true,
    active: (editor) => editor.isActive('italic'),
    can: (editor) => editor.can().toggleItalic(),
    run: (editor) =>
      editor.chain().focus().toggleItalic().run()
  },
  {
    name: 'h2',
    label: 'Heading 2',
    text: 'H2',
    toggle: true,
    active: (editor) =>
      editor.isActive('heading', { level: 2 }),
    can: (editor) =>
      blockControl(
        editor,
        editor.can().toggleHeading({ level: 2 })
      ),
    run: (editor) =>
      editor
        .chain()
        .focus()
        .toggleHeading({ level: 2 })
        .run()
  },
  {
    name: 'h3',
    label: 'Heading 3',
    text: 'H3',
    toggle: true,
    active: (editor) =>
      editor.isActive('heading', { level: 3 }),
    can: (editor) =>
      blockControl(
        editor,
        editor.can().toggleHeading({ level: 3 })
      ),
    run: (editor) =>
      editor
        .chain()
        .focus()
        .toggleHeading({ level: 3 })
        .run()
  },
  {
    name: 'blockquote',
    label: 'Quote',
    text: 'Quote',
    toggle: true,
    active: (editor) => editor.isActive('blockquote'),
    can: (editor) =>
      blockControl(editor, editor.can().toggleBlockquote()),
    run: (editor) =>
      editor.chain().focus().toggleBlockquote().run()
  },
  {
    name: 'bulletList',
    label: 'Bullet list',
    text: '• List',
    toggle: true,
    active: (editor) => editor.isActive('bulletList'),
    can: (editor) =>
      blockControl(editor, editor.can().toggleBulletList()),
    run: (editor) =>
      editor.chain().focus().toggleBulletList().run()
  },
  {
    name: 'orderedList',
    label: 'Numbered list',
    text: '1. List',
    toggle: true,
    active: (editor) => editor.isActive('orderedList'),
    can: (editor) =>
      blockControl(
        editor,
        editor.can().toggleOrderedList()
      ),
    run: (editor) =>
      editor.chain().focus().toggleOrderedList().run()
  },
  {
    name: 'pullQuote',
    label: 'Pull quote',
    text: 'Pull quote',
    toggle: true,
    active: (editor) => editor.isActive('pullQuote'),
    can: (editor) =>
      editor.isActive('pullQuote') || canPullQuote(editor),
    run: (editor) =>
      editor
        .chain()
        .focus()
        .setNode(
          editor.isActive('pullQuote')
            ? 'paragraph'
            : 'pullQuote'
        )
        .setMeta(ALLOW_BLOCK_CHANGE, true)
        .run()
  },
  {
    name: 'sectionBreak',
    label: 'Section break',
    text: '* * *',
    toggle: false,
    active: () => false,
    can: (editor) =>
      !insideBlock(editor, NO_INSERT_IN) &&
      editor.can().insertContent({ type: 'sectionBreak' }),
    run: (editor) => {
      editor.commands.focus()
      insertSectionBreak(editor)
    }
  }
]

// A mouse press on a bar button leaves focus and the selection in the editor.
export const keepEditorFocus = (event: MouseEvent) =>
  event.preventDefault()

type Props = {
  editor: Editor | null
  linkOpen: boolean
  onLinkOpen: (open: boolean) => void
}

// The editor bar's formatting group and its link field.
export function FormatTools({
  editor,
  linkOpen,
  onLinkOpen
}: Props) {
  const state = useEditorState({
    editor,
    selector: ({ editor }) =>
      editor
        ? {
            controls: CONTROLS.map((control) => ({
              active: control.active(editor),
              can: control.can(editor)
            })),
            link: editor.isActive('link'),
            canLink:
              editor.isActive('link') ||
              !editor.state.selection.empty
          }
        : null
  })

  return (
    <div className={styles.group}>
      {CONTROLS.slice(0, 2).map((control, index) => (
        <ControlButton
          key={control.name}
          control={control}
          editor={editor}
          active={state?.controls[index].active ?? false}
          can={state?.controls[index].can ?? false}
        />
      ))}
      <button
        type="button"
        className={styles.button}
        aria-pressed={state?.link ?? false}
        aria-label="Link"
        title="Link (⌘K)"
        disabled={!state?.canLink && !linkOpen}
        onMouseDown={keepEditorFocus}
        onClick={() => onLinkOpen(true)}
      >
        Link
      </button>
      {linkOpen && editor && (
        <LinkField
          editor={editor}
          onClose={() => onLinkOpen(false)}
        />
      )}
      {CONTROLS.slice(2).map((control, index) => (
        <ControlButton
          key={control.name}
          control={control}
          editor={editor}
          active={
            state?.controls[index + 2].active ?? false
          }
          can={state?.controls[index + 2].can ?? false}
        />
      ))}
    </div>
  )
}

function ControlButton({
  control,
  editor,
  active,
  can
}: {
  control: Control
  editor: Editor | null
  active: boolean
  can: boolean
}) {
  return (
    <button
      type="button"
      className={`${styles.button} ${styles[control.name] ?? ''}`}
      aria-pressed={control.toggle ? active : undefined}
      aria-label={control.label}
      title={
        control.shortcut
          ? `${control.label} (${control.shortcut})`
          : control.label
      }
      disabled={!can}
      onMouseDown={keepEditorFocus}
      onClick={() => {
        if (editor) control.run(editor)
      }}
    >
      {control.text}
    </button>
  )
}

function LinkField({
  editor,
  onClose
}: {
  editor: Editor
  onClose: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [href, setHref] = useState(
    () =>
      (editor.getAttributes('link').href as string) ?? ''
  )

  useEffect(() => {
    input.current?.focus()
    input.current?.select()
  }, [])

  const apply = () => {
    const value = href.trim()
    const chain = editor
      .chain()
      .focus()
      .extendMarkRange('link')
    if (value) chain.setLink({ href: value }).run()
    else chain.unsetLink().run()
    onClose()
  }

  return (
    <input
      ref={input}
      className={`${styles.input} ${styles.linkInput}`}
      type="text"
      inputMode="url"
      aria-label="Link address"
      placeholder="https://… (Enter to apply)"
      spellCheck={false}
      autoCapitalize="off"
      value={href}
      onChange={(event) => setHref(event.target.value)}
      onBlur={onClose}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          apply()
        } else if (event.key === 'Escape') {
          event.preventDefault()
          onClose()
          editor.commands.focus()
        }
      }}
    />
  )
}
