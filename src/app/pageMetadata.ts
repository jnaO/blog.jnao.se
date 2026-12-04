import type { Metadata } from 'next'
import { SITE_NAME } from '@/constants'
import { FEED_ALTERNATES } from '@/feeds/feedAlternate'
import type { PostImage } from '@/posts/postFile'
import { SHARE_IMAGE } from './shareImage'

type PageMetadataInput = {
  path: string
  title: string
  description?: string
  image?: Pick<
    PostImage,
    'src' | 'alt' | 'width' | 'height'
  >
} & (
  | { type?: 'website' }
  | { type: 'article'; publishedTime: string }
)

const ogImage = ({
  src,
  alt,
  width,
  height
}: NonNullable<PageMetadataInput['image']>) => ({
  url: src,
  alt,
  ...(width !== undefined && { width }),
  ...(height !== undefined && { height })
})

// Next replaces the layout's `openGraph` wholesale when a page sets
// one.
export function pageMetadata(
  input: PageMetadataInput
): Metadata {
  const { path, title, description, image } = input
  const shared = {
    url: path,
    title,
    ...(description !== undefined && { description }),
    siteName: SITE_NAME,
    images: [ogImage(image ?? SHARE_IMAGE)]
  }
  return {
    title,
    ...(description !== undefined && { description }),
    alternates: {
      canonical: path,
      types: FEED_ALTERNATES
    },
    openGraph:
      input.type === 'article'
        ? {
            type: 'article',
            ...shared,
            publishedTime: input.publishedTime
          }
        : { type: 'website', ...shared }
  }
}
