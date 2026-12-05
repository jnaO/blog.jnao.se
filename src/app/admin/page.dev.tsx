import type { Metadata } from 'next'
import Link from 'next/link'
import { guardAdminPage } from '@/admin/gate'
import { NewPostForm } from '@/admin/NewPostForm'
import { formatPostDate } from '@/posts/date'
import { getPosts } from '@/posts/loader'
import styles from './page.module.scss'

export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false }
}

export default async function AdminPage() {
  await guardAdminPage()
  const posts = await getPosts({ includeDrafts: true })
  return (
    <main className={styles.admin}>
      <h1 className={styles.title}>Admin</h1>
      <NewPostForm />
      {posts.length > 0 ? (
        <ol className={styles.posts}>
          {posts.map((meta) => (
            <li key={meta.slug} className={styles.post}>
              <Link href={`/${meta.slug}`}>
                {meta.title}
              </Link>
              <Link
                href={`/admin/${meta.slug}`}
                aria-label={`Edit ${meta.title}`}
              >
                Edit
              </Link>
              <time
                className={styles.date}
                dateTime={meta.date}
              >
                {formatPostDate(meta.date, meta.lang)}
              </time>
              {meta.draft && (
                <span className={styles.draft}>Draft</span>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className={styles.empty}>No posts yet.</p>
      )}
    </main>
  )
}
