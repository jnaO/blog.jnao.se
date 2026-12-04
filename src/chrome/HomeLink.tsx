'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { SITE_NAME } from '@/constants'

export function HomeLink({
  className
}: {
  className?: string
}) {
  const current = usePathname() === '/'
  return (
    <Link
      href="/"
      className={className}
      aria-current={current ? 'page' : undefined}
    >
      {SITE_NAME}
    </Link>
  )
}
