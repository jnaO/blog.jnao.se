import {
  FEED_PATH,
  SITE_DESCRIPTION,
  SITE_NAME
} from '@/constants'
import type { PostSummary } from '@/posts/loader'
import { DEFAULT_LANG } from '@/posts/postFile'
import { absoluteUrl } from './absoluteUrl'

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;'
}

const FORBIDDEN =
  // biome-ignore lint/suspicious/noControlCharactersInRegex: the pattern matches the control characters XML 1.0 forbids.
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g

const escapeXml = (text: string) =>
  text
    .replace(FORBIDDEN, '')
    .replace(/[&<>"']/g, (char) => ESCAPES[char])

const tag = (name: string, text: string) =>
  `<${name}>${escapeXml(text)}</${name}>`

const item = ({ meta, summary }: PostSummary) => {
  const url = absoluteUrl(`/${meta.slug}`)
  return [
    '    <item>',
    `      ${tag('title', meta.title)}`,
    `      ${tag('link', url)}`,
    `      <guid isPermaLink="true">${escapeXml(url)}</guid>`,
    `      ${tag('pubDate', new Date(`${meta.date}T00:00:00Z`).toUTCString())}`,
    `      ${tag('dc:language', meta.lang)}`,
    ...(summary
      ? [`      ${tag('description', summary)}`]
      : []),
    '    </item>'
  ].join('\n')
}

export const rssFeed = (posts: PostSummary[]) =>
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    '  <channel>',
    `    ${tag('title', SITE_NAME)}`,
    `    ${tag('link', absoluteUrl('/'))}`,
    `    ${tag('description', SITE_DESCRIPTION)}`,
    `    ${tag('language', DEFAULT_LANG)}`,
    `    <atom:link href="${escapeXml(absoluteUrl(FEED_PATH))}" rel="self" type="application/rss+xml"/>`,
    ...posts.map(item),
    '  </channel>',
    '</rss>',
    ''
  ].join('\n')
