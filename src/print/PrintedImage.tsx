'use client'

import { NewspaperImage } from 'newspaper-image'
import settings from './settings.json'

export type PrintedImageProps = {
  src: string
  alt: string
  width?: number
  height?: number
  loading?: 'lazy' | 'eager'
  fetchPriority?: 'high' | 'low' | 'auto'
  printIn?: boolean
}

const BLOCK = { display: 'block' } as const

export function PrintedImage(props: PrintedImageProps) {
  return (
    <NewspaperImage
      {...props}
      settings={settings}
      style={BLOCK}
    />
  )
}
