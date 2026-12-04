import type { Extensions } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'

// Imported by markdown.ts and render.ts; parsing, writing and rendering share this list.
export const postExtensions: Extensions = [
  StarterKit.configure({
    code: false,
    codeBlock: false,
    strike: false,
    underline: false,
    horizontalRule: false,
    heading: { levels: [2, 3] },
    link: {
      openOnClick: false,
      HTMLAttributes: { target: null, rel: null }
    }
  })
]
