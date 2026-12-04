import { type NextRequest, NextResponse } from 'next/server'
import { markdownDestination } from '@/feeds/negotiation'

export function proxy(request: NextRequest) {
  const destination = markdownDestination(
    request.nextUrl.pathname,
    request.headers.get('accept')
  )
  if (!destination) return NextResponse.next()
  return NextResponse.rewrite(
    new URL(destination, request.url)
  )
}

export const config = {
  matcher: ['/', '/:slug([a-z0-9]+(?:-[a-z0-9]+)*)']
}
