import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { Masthead } from '@/chrome/Masthead'
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL
} from '@/constants'
import { FEED_ALTERNATES } from '@/feeds/feedAlternate'
import { PAPER, themeVariables } from '@/theme/colours'
import { fontVariables } from '@/theme/fonts'
import './globals.scss'
import { headScript } from './headScript'

export const siteMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  alternates: { types: FEED_ALTERNATES }
}

export const siteViewport: Viewport = {
  themeColor: [
    {
      media: '(prefers-color-scheme: light)',
      color: PAPER.light
    },
    {
      media: '(prefers-color-scheme: dark)',
      color: PAPER.dark
    }
  ]
}

export function Document({
  lang,
  children
}: {
  lang: string
  children: ReactNode
}) {
  return (
    <html
      lang={lang}
      className={fontVariables}
      style={themeVariables()}
      suppressHydrationWarning
    >
      <head>
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: headScript is a constant built from themeChoice.ts and printChoice.ts.
          dangerouslySetInnerHTML={{ __html: headScript }}
        />
      </head>
      <body>
        <Masthead />
        {children}
        <Analytics />
      </body>
    </html>
  )
}
