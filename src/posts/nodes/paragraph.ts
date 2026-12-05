import BaseParagraph from '@tiptap/extension-paragraph'

// Line starts that CommonMark reads as a heading, list item or thematic break; the first character gets a backslash escape. The text writer already escapes `*` and `_` and writes `>` as &gt;.
const BLOCK_STARTS: [RegExp, string][] = [
  [/^#{1,6}(?=[ \t]|$)/, '\\$&'],
  [/^[-+](?=[ \t]|$)/, '\\$&'],
  [/^(\d{1,9})([.)])(?=[ \t]|$)/, '$1\\$2'],
  [/^-(?:[ \t]*-){2,}[ \t]*$/, '\\$&']
]

export const escapeBlockStarts = (markdown: string) =>
  markdown
    .split('\n')
    .map((line) =>
      BLOCK_STARTS.reduce(
        (escaped, [pattern, replacement]) =>
          escaped.replace(pattern, replacement),
        line
      )
    )
    .join('\n')

export const Paragraph = BaseParagraph.extend({
  renderMarkdown(node, helpers, context) {
    return escapeBlockStarts(
      this.parent?.(node, helpers, context) ?? ''
    )
  }
})
