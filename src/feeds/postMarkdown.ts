import type { PostMeta } from '@/posts/postFile'
import { absoluteUrl } from './absoluteUrl'

export const postMarkdown = (
  meta: PostMeta,
  markdown: string
) =>
  [
    `# ${meta.title}`,
    ...(meta.standfirst ? [meta.standfirst] : []),
    `${meta.date} · ${absoluteUrl(`/${meta.slug}`)}`,
    markdown
  ].join('\n\n')
