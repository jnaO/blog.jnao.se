import type { Extensions } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { Figure } from './nodes/figure'
import {
  Footnote,
  FootnoteReference,
  Footnotes
} from './nodes/footnote'
import { PullQuote } from './nodes/pullQuote'
import { SectionBreak } from './nodes/sectionBreak'

// Imported by markdown.ts and render.ts; parsing, writing and rendering share this list.
export const postExtensions: Extensions = [
  StarterKit.configure({
    codeBlock: false,
    strike: false,
    underline: false,
    horizontalRule: false,
    heading: { levels: [2, 3] },
    // TrailingNode acts only in an editor view; footnotes must stay the last block.
    trailingNode: { notAfter: ['footnotes'] },
    link: {
      openOnClick: false,
      HTMLAttributes: { target: null, rel: null }
    }
  }),
  Figure,
  PullQuote,
  SectionBreak,
  FootnoteReference,
  Footnotes,
  Footnote
]
