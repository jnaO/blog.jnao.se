export const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Marked ends an open paragraph at the index a block tokenizer's `start` returns.
export const containerStart = (name: string) => {
  const pattern = new RegExp(
    `^:::${escapeRegExp(name)}(?:[ \\t]|$)`,
    'm'
  )
  return (src: string) => src.search(pattern)
}

// Container content is read back from exactly one line.
export const assertSingleLine = (
  markdown: string,
  what: string
) => {
  if (/[\r\n]/.test(markdown)) {
    throw new Error(
      `A ${what} cannot contain a line break: "${markdown}"`
    )
  }
  return markdown
}
