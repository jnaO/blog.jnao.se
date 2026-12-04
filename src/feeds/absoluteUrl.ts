import { SITE_URL } from '@/constants'

export const absoluteUrl = (path: string) =>
  new URL(path, SITE_URL).href
