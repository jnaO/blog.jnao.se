import { Node } from '@tiptap/core'

export const SectionBreak = Node.create({
  name: 'sectionBreak',
  group: 'block',
  atom: true,

  parseHTML() {
    return [{ tag: 'hr' }]
  },

  renderHTML() {
    return ['hr', { class: 'section-break' }]
  },

  // marked's `hr` token covers every thematic break (---, ***, ___).
  markdownTokenName: 'hr',

  parseMarkdown: (_token, helpers) =>
    helpers.createNode('sectionBreak'),

  // `---` directly under a text line reads as a setext heading.
  renderMarkdown: () => '* * *'
})
