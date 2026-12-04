import type { ReactNode } from 'react'
import { DEFAULT_LANG } from '@/posts/postFile'
import {
  Document,
  siteMetadata,
  siteViewport
} from '../Document'
import { loadPost } from './loadPost'

export const metadata = siteMetadata
export const viewport = siteViewport

// Also renders the 404 for an unknown slug, so the post may be undefined.
export default async function PostLayout({
  children,
  params
}: {
  children: ReactNode
  params: Promise<{ slug: string }>
}) {
  const post = await loadPost((await params).slug)
  return (
    <Document lang={post?.meta.lang ?? DEFAULT_LANG}>
      {children}
    </Document>
  )
}
