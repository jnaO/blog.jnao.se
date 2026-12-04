import type { MetadataRoute } from 'next'
import { absoluteUrl } from '@/feeds/absoluteUrl'

export const dynamic = 'force-static'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      other: {
        'Content-Signal':
          'ai-train=no, search=yes, ai-input=yes'
      }
    },
    sitemap: absoluteUrl('/sitemap.xml')
  }
}
