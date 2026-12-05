'use client'

import { useRef } from 'react'
import type { PostMeta } from '@/posts/postFile'
import styles from './Editor.module.scss'
import { datelineText } from './headerText'
import { PlainEditable } from './PlainEditable'

type Props = {
  initial: PostMeta
  meta: PostMeta
  onChange: (patch: Partial<PostMeta>) => void
  onEnterBody: () => void
}

// The post page's header with the headline, standfirst and date editable in place.
export function PostHeader({
  initial,
  meta,
  onChange,
  onEnterBody
}: Props) {
  const standfirst = useRef<HTMLElement>(null)
  const date = useRef<HTMLInputElement>(null)
  return (
    <header>
      <PlainEditable
        as="h1"
        initial={initial.title}
        placeholder="Headline"
        onChange={(title) => onChange({ title })}
        onEnter={() => standfirst.current?.focus()}
      />
      <PlainEditable
        as="p"
        className="standfirst"
        ref={standfirst}
        initial={initial.standfirst ?? ''}
        placeholder="Standfirst"
        onChange={(value) =>
          onChange({ standfirst: value })
        }
        onEnter={onEnterBody}
      />
      <label
        className={`dateline ${styles.dateline}`}
        onClick={(event) => {
          event.preventDefault()
          date.current?.focus()
          date.current?.showPicker()
        }}
      >
        {datelineText(meta.date, meta.lang)}
        <input
          ref={date}
          className={styles.dateInput}
          type="date"
          aria-label="Date"
          required
          value={meta.date}
          onKeyDown={(event) => {
            if (
              event.key === 'Enter' ||
              event.key === ' '
            ) {
              event.preventDefault()
              event.currentTarget.showPicker()
            }
          }}
          onChange={(event) => {
            if (event.target.value) {
              onChange({ date: event.target.value })
            }
          }}
        />
      </label>
    </header>
  )
}
