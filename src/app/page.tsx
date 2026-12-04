import Link from 'next/link'
import { SITE_DESCRIPTION, SITE_NAME } from '@/constants'
import { formatPostDate } from '@/posts/date'
import {
  getPostSummaries,
  type PostSummary
} from '@/posts/loader'
import styles from './page.module.scss'
import { pageMetadata } from './pageMetadata'

export const metadata = pageMetadata({
  path: '/',
  title: SITE_NAME,
  description: SITE_DESCRIPTION
})

function Entry({ meta, summary }: PostSummary) {
  return (
    <article className={styles.entry} lang={meta.lang}>
      <h2 className={styles.headline}>
        <Link href={`/${meta.slug}`}>{meta.title}</Link>
      </h2>
      <time
        className={styles.dateline}
        dateTime={meta.date}
      >
        {formatPostDate(meta.date, meta.lang)}
      </time>
      {summary && (
        <p className={styles.summary}>{summary}</p>
      )}
    </article>
  )
}

export default async function Home() {
  const posts = await getPostSummaries()
  return (
    <main className={styles.front}>
      <h1 className={styles.visuallyHidden}>{SITE_NAME}</h1>
      {posts.length > 0 ? (
        <ol className={styles.index}>
          {posts.map((post) => (
            <li key={post.meta.slug}>
              <Entry {...post} />
            </li>
          ))}
        </ol>
      ) : (
        <p className={styles.empty}>
          No posts yet. Check back soon.
        </p>
      )}
    </main>
  )
}
