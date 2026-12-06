import {
  type AnyExtension,
  Extension,
  type Extensions
} from '@tiptap/core'
import { Placeholder } from '@tiptap/extensions'
import { ReactNodeViewRenderer } from '@tiptap/react'
import { postExtensions } from '@/posts/extensions'
import { Figure } from '@/posts/nodes/figure'
import { Footnote } from '@/posts/nodes/footnote'
import { PullQuote } from '@/posts/nodes/pullQuote'
import { Video } from '@/posts/nodes/video'
import { exitBlock } from './blockCommands'
import { blockGuardPlugin } from './blockGuard'
import { FigureView, PRINT_ATTRIBUTE } from './FigureView'
import {
  figureBackspace,
  figureDelete
} from './figureCommands'
import {
  footnotePlugin,
  noteKeyBlocked
} from './footnoteRules'
import { VideoView } from './VideoView'

export const BODY_PLACEHOLDER = 'Start writing…'

const EditorPullQuote = PullQuote.extend({
  addKeyboardShortcuts() {
    return {
      Enter: () => exitBlock(this.editor, 'pullQuote')
    }
  }
})

// Every event inside a print but drag and drop goes to the print's button.
const stopPrintEvents = ({ event }: { event: Event }) =>
  !event.type.startsWith('drag') &&
  event.type !== 'drop' &&
  event.target instanceof Element &&
  event.target.closest(`[${PRINT_ATTRIBUTE}]`) !== null

// Priority 1000: its Enter runs before StarterKit's.
const EditorFigure = Figure.extend({
  priority: 1000,
  addNodeView() {
    return ReactNodeViewRenderer(FigureView, {
      as: 'figure',
      className: 'figure',
      attrs: ({ node }) => ({
        'data-size': node.attrs.size,
        'data-float': node.attrs.float
      }),
      stopEvent: stopPrintEvents
    })
  },
  addKeyboardShortcuts() {
    return {
      Enter: () => exitBlock(this.editor, 'figure')
    }
  }
})

// Priority 1000: its Enter runs before StarterKit's.
const EditorVideo = Video.extend({
  priority: 1000,
  addNodeView() {
    return ReactNodeViewRenderer(VideoView, {
      as: 'figure',
      className: 'figure',
      attrs: ({ node }) => ({
        'data-size': node.attrs.size,
        'data-float': node.attrs.float,
        ...(node.attrs.start > 0
          ? { 'data-start': node.attrs.start }
          : {})
      }),
      stopEvent: stopPrintEvents
    })
  },
  addKeyboardShortcuts() {
    return {
      Enter: () => exitBlock(this.editor, 'video')
    }
  }
})

// Priority 1000: Backspace and Delete around figure and video captions run before StarterKit's.
// The keys @tiptap/core's keymap sends to joinBackward and joinForward, for every platform. Ctrl-Alt-Backspace is a forward delete there.
const BACKSPACE_KEYS = [
  'Backspace',
  'Mod-Backspace',
  'Shift-Backspace',
  'Alt-Backspace',
  'Ctrl-h'
]
const DELETE_KEYS = [
  'Delete',
  'Mod-Delete',
  'Alt-Delete',
  'Ctrl-d',
  'Alt-d',
  'Ctrl-Alt-Backspace'
]

const CaptionKeys = Extension.create({
  name: 'captionKeys',
  priority: 1000,
  addKeyboardShortcuts() {
    return {
      ...Object.fromEntries(
        BACKSPACE_KEYS.map((key) => [
          key,
          () => figureBackspace(this.editor)
        ])
      ),
      ...Object.fromEntries(
        DELETE_KEYS.map((key) => [
          key,
          () => figureDelete(this.editor)
        ])
      )
    }
  }
})

const EditorFootnote = Footnote.extend({
  priority: 1000,
  addKeyboardShortcuts() {
    return {
      Enter: () =>
        noteKeyBlocked(this.editor.state, 'Enter'),
      Backspace: () =>
        noteKeyBlocked(this.editor.state, 'Backspace'),
      Delete: () =>
        noteKeyBlocked(this.editor.state, 'Delete')
    }
  }
})

const FootnoteRules = Extension.create({
  name: 'footnoteRules',
  addProseMirrorPlugins: () => [footnotePlugin()]
})

// Priority 1001: its handleTextInput runs before every extension's input rules.
const BlockGuard = Extension.create({
  name: 'blockGuard',
  priority: 1001,
  addProseMirrorPlugins: () => [blockGuardPlugin()]
})

const EDITOR_NODES: Record<string, AnyExtension> = {
  figure: EditorFigure,
  footnote: EditorFootnote,
  pullQuote: EditorPullQuote,
  video: EditorVideo
}

// postExtensions with editor-only node behaviour swapped in by name, plus editor-only extensions; the schema is postExtensions' schema.
export const editorExtensions: Extensions = [
  ...postExtensions.map(
    (extension) => EDITOR_NODES[extension.name] ?? extension
  ),
  BlockGuard,
  CaptionKeys,
  FootnoteRules,
  Placeholder.configure({
    placeholder: ({ editor, node }) =>
      editor.isEmpty && node.type.name === 'paragraph'
        ? BODY_PLACEHOLDER
        : ''
  })
]
