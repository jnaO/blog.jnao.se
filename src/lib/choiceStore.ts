// An external store for useSyncExternalStore over one stored choice.
// The snapshot is held in memory: read on first use and on sync(), and
// set by choose() whether or not write() reaches storage.
export function createChoiceStore<T>({
  read,
  write,
  apply
}: {
  read: () => T
  write: (choice: T) => void
  apply: (choice: T) => void
}) {
  let choice: { value: T } | undefined
  const listeners = new Set<() => void>()
  const notify = () => {
    for (const listener of listeners) listener()
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    getSnapshot(): T {
      choice ??= { value: read() }
      return choice.value
    },
    choose(next: T) {
      choice = { value: next }
      write(next)
      apply(next)
      notify()
    },
    sync() {
      choice = { value: read() }
      apply(choice.value)
      notify()
    }
  }
}
