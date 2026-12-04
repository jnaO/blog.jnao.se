import { FEED_PATH, SITE_NAME } from '@/constants'

export const FEED_ALTERNATES = {
  'application/rss+xml': [
    { url: FEED_PATH, title: SITE_NAME }
  ]
}
