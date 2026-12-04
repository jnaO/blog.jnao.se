type Range = { type: string; q: number; at: number }

const parseRange = (part: string, at: number): Range => {
  const [type, ...params] = part
    .split(';')
    .map((s) => s.trim())
  const weight = params
    .map((param) => /^q=(\d*\.?\d+)$/i.exec(param)?.[1])
    .find((value) => value !== undefined)
  const q = weight === undefined ? 1 : Number(weight)
  return {
    type: type.toLowerCase(),
    q: Math.min(Math.max(q, 0), 1),
    at
  }
}

const qualityFor = (ranges: Range[], types: string[]) =>
  types
    .map((type) =>
      ranges.find((range) => range.type === type)
    )
    .find((range) => range !== undefined)

export const prefersMarkdown = (accept: string | null) => {
  const ranges = (accept ?? '')
    .split(',')
    .map((part, at) => parseRange(part, at))
  const markdown = ranges.find(
    (range) => range.type === 'text/markdown'
  )
  if (!markdown || markdown.q === 0) return false
  const explicitHtml = ranges.find(
    (range) => range.type === 'text/html'
  )
  const html = qualityFor(ranges, [
    'text/html',
    'text/*',
    '*/*'
  ])
  if (!html || markdown.q > html.q) return true
  if (markdown.q < html.q) return false
  return !explicitHtml || markdown.at < explicitHtml.at
}
