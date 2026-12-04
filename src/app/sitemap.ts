import type { MetadataRoute } from 'next'
import { absoluteUrl } from '@/feeds/absoluteUrl'
import { getPosts } from '@/posts/loader'

export const dynamic = 'force-static'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await getPosts()
  return [
    {
      url: absoluteUrl('/'),
      ...(posts[0] && { lastModified: posts[0].date })
    },
    ...posts.map(({ slug, date }) => ({
      url: absoluteUrl(`/${slug}`),
      lastModified: date
    }))
  ]
}
