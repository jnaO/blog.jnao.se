'use client'

import { type ReactNode, useId } from 'react'
import type { PostMeta } from '@/posts/postFile'
import styles from './Editor.module.scss'

type Props = {
  meta: PostMeta
  onChange: (patch: Partial<PostMeta>) => void
  children?: ReactNode
}

// The editor bar's "Post settings" disclosure: the frontmatter fields with no place on the published page.
export function PostSettings({
  meta,
  onChange,
  children
}: Props) {
  const id = useId()
  return (
    <details className={styles.settings}>
      <summary className={styles.button}>
        Post settings
      </summary>
      <div className={styles.panel}>
        <label
          className={styles.field}
          htmlFor={`${id}-lang`}
        >
          Language
          <input
            id={`${id}-lang`}
            className={styles.input}
            type="text"
            value={meta.lang}
            spellCheck={false}
            autoCapitalize="off"
            onChange={(event) =>
              onChange({ lang: event.target.value.trim() })
            }
          />
        </label>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={meta.draft}
            onChange={(event) =>
              onChange({ draft: event.target.checked })
            }
          />
          Draft
        </label>
        {children}
      </div>
    </details>
  )
}
