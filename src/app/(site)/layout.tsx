import type { ReactNode } from 'react'
import { DEFAULT_LANG } from '@/posts/postFile'
import { Document, siteMetadata } from '../Document'

export const metadata = siteMetadata

export default function SiteLayout({
  children
}: {
  children: ReactNode
}) {
  return <Document lang={DEFAULT_LANG}>{children}</Document>
}
