import type { Metadata } from 'next'
import Link from 'next/link'
import styles from './not-found.module.scss'

export const metadata: Metadata = {
  title: 'Page not found'
}

export default function NotFound() {
  return (
    <main className={styles.notFound}>
      <h1>Page not found</h1>
      <p>
        There is no page at this address. Check the link for
        a typo.
      </p>
      <p>
        <Link href="/">Go to the front page</Link>
      </p>
    </main>
  )
}
