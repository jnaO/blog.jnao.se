import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { Masthead } from '@/chrome/Masthead'
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL
} from '@/constants'
import { PAPER, themeVariables } from '@/theme/colours'
import { fontVariables } from '@/theme/fonts'
import './globals.scss'

export const siteMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_NAME,
  description: SITE_DESCRIPTION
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
    >
      <body>
        <Masthead />
        {children}
        <Analytics />
      </body>
    </html>
  )
}
