'use client'

import { type Ref, useState } from 'react'
import { singleLine } from './headerText'

type Props = {
  as: 'h1' | 'p' | 'span'
  className?: string
  initial: string
  placeholder: string
  onChange: (value: string) => void
  onEnter?: () => void
  ref?: Ref<HTMLElement>
}

// An uncontrolled one-line plain-text field in the post's own markup. Its text is `initial` at mount; React never rewrites it.
export function PlainEditable({
  as: Tag,
  className,
  initial,
  placeholder,
  onChange,
  onEnter,
  ref
}: Props) {
  const [text] = useState(initial)
  const [empty, setEmpty] = useState(initial === '')
  return (
    <Tag
      ref={ref as Ref<never>}
      className={className}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      data-placeholder={placeholder}
      data-empty={empty || undefined}
      onInput={(event) => {
        const value = singleLine(
          event.currentTarget.innerText
        )
        setEmpty(value === '')
        onChange(value)
      }}
      onKeyDown={(event) => {
        if (
          event.key === 'Enter' &&
          !event.nativeEvent.isComposing
        ) {
          event.preventDefault()
          onEnter?.()
        }
      }}
    >
      {text}
    </Tag>
  )
}
