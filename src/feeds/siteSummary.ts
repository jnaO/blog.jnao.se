import {
  AUTHOR_URL,
  FEED_PATH,
  SITE_DESCRIPTION,
  SITE_NAME
} from '@/constants'
import type { PostSummary } from '@/posts/loader'
import { absoluteUrl } from './absoluteUrl'

const entry = ({ meta, summary }: PostSummary) =>
  `- [${meta.title}](${absoluteUrl(`/${meta.slug}`)})${summary ? `: ${summary}` : ''} (${meta.date})`

export const siteSummary = (posts: PostSummary[]) =>
  [
    `# ${SITE_NAME}`,
    '',
    `> ${SITE_DESCRIPTION}`,
    '',
    '## Posts',
    '',
    ...(posts.length
      ? posts.map(entry)
      : ['No posts yet.']),
    '',
    '## Elsewhere',
    '',
    `- [RSS feed](${absoluteUrl(FEED_PATH)})`,
    `- [jnaO](${AUTHOR_URL})`,
    ''
  ].join('\n')
