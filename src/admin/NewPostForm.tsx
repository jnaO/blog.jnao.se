'use client'

import { useRouter } from 'next/navigation'
import { type FormEvent, useId, useState } from 'react'
import styles from './NewPostForm.module.scss'
import { submitNewPost } from './newPost'

type Status =
  | { kind: 'idle' }
  | { kind: 'pending' }
  | { kind: 'created'; slug: string }
  | { kind: 'error'; message: string }

export function NewPostForm() {
  const router = useRouter()
  const id = useId()
  const [title, setTitle] = useState('')
  const [status, setStatus] = useState<Status>({
    kind: 'idle'
  })

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setStatus({ kind: 'pending' })
    const result = await submitNewPost(title)
    if ('slug' in result) {
      setTitle('')
      setStatus({ kind: 'created', slug: result.slug })
      router.push(`/admin/${result.slug}`)
    } else {
      setStatus({ kind: 'error', message: result.error })
    }
  }

  const errorId = `${id}-error`
  const failed = status.kind === 'error'

  return (
    <form className={styles.form} onSubmit={submit}>
      <label className={styles.label} htmlFor={id}>
        Title
      </label>
      <div className={styles.row}>
        <input
          className={styles.input}
          id={id}
          type="text"
          required
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          aria-invalid={failed || undefined}
          aria-describedby={failed ? errorId : undefined}
        />
        <button
          className={styles.button}
          type="submit"
          disabled={status.kind === 'pending'}
        >
          New post
        </button>
      </div>
      {failed && (
        <p
          className={styles.error}
          id={errorId}
          role="alert"
        >
          {status.message}
        </p>
      )}
      {status.kind === 'created' && (
        <p className={styles.created} role="status">
          Created /{status.slug}.
        </p>
      )}
    </form>
  )
}
