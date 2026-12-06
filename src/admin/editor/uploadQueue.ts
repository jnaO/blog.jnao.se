import type { Uploaded } from './api'

type Job = { files: File[]; pos: number }

// Uploads files one at a time, in the order they were added. Files added while an upload runs wait their turn; each batch's blocks go in at its position, mapped through every edit since (map()), each after the one before it.
export function createUploadQueue<T>({
  upload,
  insert,
  onFile,
  onError,
  onDone,
  stopped
}: {
  upload: (file: File) => Promise<Uploaded<T>>
  // Inserts a block at pos and returns the position after it.
  insert: (
    pos: number,
    item: Extract<Uploaded<T>, { ok: true }>
  ) => number
  // The file uploading now; undefined once the queue is empty.
  onFile: (name: string | undefined) => void
  onError: (message: string) => void
  // Called once the queue is empty, unless stopped.
  onDone: () => void
  // True once the editor is gone; the queue then drops its jobs.
  stopped: () => boolean
}) {
  const jobs: Job[] = []
  let running = false

  const run = async () => {
    running = true
    try {
      while (jobs.length > 0) {
        const job = jobs[0]
        const file = job.files.shift()
        if (!file) {
          jobs.shift()
          continue
        }
        onFile(file.name)
        const result = await upload(file)
        if (stopped()) {
          jobs.length = 0
          return
        }
        if (result.ok) job.pos = insert(job.pos, result)
        else onError(`${file.name}: ${result.error}`)
      }
      onDone()
    } finally {
      running = false
      onFile(undefined)
    }
  }

  return {
    add(files: readonly File[], pos: number) {
      if (files.length === 0) return
      jobs.push({ files: [...files], pos })
      if (!running) run()
    },
    map(mapping: (pos: number) => number) {
      for (const job of jobs) job.pos = mapping(job.pos)
    },
    busy: () => running
  }
}

// True when the editor had focus as the upload began and focus is now in the editor, on the body or nowhere.
export const shouldRefocus = (
  hadFocus: boolean,
  active: Element | null,
  editorDom: Element,
  body: Element
) =>
  hadFocus &&
  (active === null ||
    active === body ||
    editorDom.contains(active))
