'use client'

import type { Editor } from '@tiptap/core'
import { useEditorState } from '@tiptap/react'
import { useRouter } from 'next/navigation'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import type { PostMeta } from '@/posts/postFile'
import { buildSave, submitPost } from './api'
import {
  leavePrompt,
  linkClick,
  navigatesAway
} from './leaveGuard'

export type SaveStatus =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'saved' }
  | { kind: 'error'; message: string }

// Saving, dirty state, Cmd-S/Ctrl-S and the leave warnings for one post; `publishing` (a clip being published) also warns.
export function useSave(
  slug: string,
  editor: Editor | null,
  meta: PostMeta,
  publishing = false
) {
  const doc = useEditorState({
    editor,
    selector: ({ editor }) => editor?.state.doc ?? null,
    equalityFn: (a, b) => a === b
  })
  const current = useMemo(
    () => (doc ? buildSave(meta, doc.toJSON()) : null),
    [doc, meta]
  )
  const key =
    current?.ok === true
      ? JSON.stringify(current.post)
      : undefined
  const router = useRouter()
  const [saved, setSaved] = useState<string | null>(null)
  const [status, setStatus] = useState<SaveStatus>({
    kind: 'idle'
  })

  // The editor's first state is the saved baseline.
  useEffect(() => {
    if (saved === null && current) setSaved(key ?? '')
  }, [saved, current, key])

  const dirty = saved !== null && key !== saved

  const save = useCallback(async () => {
    if (!current || !dirty || status.kind === 'saving') {
      return
    }
    if (!current.ok) {
      setStatus({ kind: 'error', message: current.error })
      return
    }
    setStatus({ kind: 'saving' })
    const result = await submitPost(slug, current.post)
    if (result.ok) {
      setSaved(JSON.stringify(current.post))
      setStatus({ kind: 'saved' })
      router.refresh()
    } else {
      setStatus({ kind: 'error', message: result.error })
    }
  }, [current, dirty, router, slug, status.kind])

  const saveRef = useRef(save)
  saveRef.current = save
  const leaving = useRef({ dirty, publishing })
  leaving.current = { dirty, publishing }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === 's'
      ) {
        event.preventDefault()
        saveRef.current()
      }
    }
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!leavePrompt(leaving.current)) return
      event.preventDefault()
      event.returnValue = ''
    }
    const onClick = (event: MouseEvent) => {
      const prompt = leavePrompt(leaving.current)
      if (!prompt) return
      const click = linkClick(event)
      if (
        click &&
        navigatesAway(click, window.location.href) &&
        !window.confirm(prompt)
      ) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('beforeunload', onBeforeUnload)
    window.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener(
        'beforeunload',
        onBeforeUnload
      )
      window.removeEventListener('click', onClick, true)
    }
  }, [])

  return { dirty, status, save }
}
