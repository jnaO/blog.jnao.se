import { describe, expect, it } from 'vitest'
import { FEED_PATH, SITE_NAME } from '@/constants'
import { pageMetadata } from './pageMetadata'
import { SHARE_IMAGE } from './shareImage'

const types = {
  'application/rss+xml': [
    { url: FEED_PATH, title: SITE_NAME }
  ]
}

const shareImage = {
  url: SHARE_IMAGE.src,
  alt: SHARE_IMAGE.alt,
  width: 1200,
  height: 630
}

const image = {
  src: '/images/a-post/photo.jpg',
  alt: 'A photo',
  width: 1200,
  height: 800
}

describe('pageMetadata', () => {
  it('sets the canonical path and a complete website openGraph', () => {
    expect(
      pageMetadata({
        path: '/about',
        title: 'About',
        description: 'Who writes here',
        image
      })
    ).toStrictEqual({
      title: 'About',
      description: 'Who writes here',
      alternates: { canonical: '/about', types },
      openGraph: {
        type: 'website',
        url: '/about',
        title: 'About',
        description: 'Who writes here',
        siteName: SITE_NAME,
        images: [
          {
            url: '/images/a-post/photo.jpg',
            alt: 'A photo',
            width: 1200,
            height: 800
          }
        ]
      }
    })
  })

  it('omits the description and falls back to the share image when neither is given', () => {
    expect(
      pageMetadata({ path: '/bare', title: 'Bare' })
    ).toStrictEqual({
      title: 'Bare',
      alternates: { canonical: '/bare', types },
      openGraph: {
        type: 'website',
        url: '/bare',
        title: 'Bare',
        siteName: SITE_NAME,
        images: [shareImage]
      }
    })
  })

  it('omits width and height from an image that has none', () => {
    const { openGraph } = pageMetadata({
      path: '/p',
      title: 'P',
      image: { src: '/i.jpg', alt: 'I' }
    })
    expect(openGraph?.images).toStrictEqual([
      { url: '/i.jpg', alt: 'I' }
    ])
  })

  it('writes an article with its published time', () => {
    const { openGraph } = pageMetadata({
      path: '/a-post',
      title: 'A post',
      type: 'article',
      publishedTime: '2026-12-04'
    })
    expect(openGraph).toStrictEqual({
      type: 'article',
      url: '/a-post',
      title: 'A post',
      siteName: SITE_NAME,
      images: [shareImage],
      publishedTime: '2026-12-04'
    })
  })
})
