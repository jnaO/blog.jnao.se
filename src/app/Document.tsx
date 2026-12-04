import { Analytics } from '@vercel/analytics/next'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL
} from '@/constants'
import './globals.scss'

export const siteMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_NAME,
  description: SITE_DESCRIPTION
}

export function Document({
  lang,
  children
}: {
  lang: string
  children: ReactNode
}) {
  return (
    <html lang={lang}>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  )
}
