import type { Extensions } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { Figure } from './nodes/figure'
import {
  Footnote,
  FootnoteReference,
  Footnotes
} from './nodes/footnote'
import { Paragraph } from './nodes/paragraph'
import { PullQuote } from './nodes/pullQuote'
import { SectionBreak } from './nodes/sectionBreak'
import { Video } from './nodes/video'

// Imported by markdown.ts and render.ts; parsing, writing and rendering share this list.
export const postExtensions: Extensions = [
  StarterKit.configure({
    paragraph: false,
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
  Paragraph,
  Figure,
  Video,
  PullQuote,
  SectionBreak,
  FootnoteReference,
  Footnotes,
  Footnote
]
