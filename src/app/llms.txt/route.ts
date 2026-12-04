import { siteSummary } from '@/feeds/siteSummary'
import { getPostSummaries } from '@/posts/loader'

export const dynamic = 'force-static'

export async function GET() {
  return new Response(
    siteSummary(await getPostSummaries()),
    {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8'
      }
    }
  )
}
