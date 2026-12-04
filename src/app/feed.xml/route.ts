import { rssFeed } from '@/feeds/rss'
import { getPostSummaries } from '@/posts/loader'

export const dynamic = 'force-static'

export async function GET() {
  return new Response(rssFeed(await getPostSummaries()), {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8'
    }
  })
}
