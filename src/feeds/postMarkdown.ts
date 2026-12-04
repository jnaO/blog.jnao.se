import type { PostMeta } from '@/posts/postFile'
import { absoluteUrl } from './absoluteUrl'
import { escapeMarkdown } from './markdownText'

export const postMarkdown = (
  meta: PostMeta,
  markdown: string
) => {
  const standfirst = meta.standfirst?.trim()
  return [
    `# ${escapeMarkdown(meta.title)}`,
    ...(standfirst ? [standfirst] : []),
    `${meta.date} · ${absoluteUrl(`/${meta.slug}`)}`,
    markdown
  ].join('\n\n')
}
