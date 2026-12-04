import type { PostMeta } from '@/posts/postFile'
import { absoluteUrl } from './absoluteUrl'
import { escapeMarkdown } from './markdownText'

export const postMarkdown = (
  meta: PostMeta,
  markdown: string
) =>
  [
    `# ${escapeMarkdown(meta.title)}`,
    ...(meta.standfirst ? [meta.standfirst] : []),
    `${meta.date} · ${absoluteUrl(`/${meta.slug}`)}`,
    markdown
  ].join('\n\n')
