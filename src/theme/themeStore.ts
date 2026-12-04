import {
  readThemeChoice,
  storeThemeChoice,
  type ThemeChoice
} from './themeChoice'

type ThemeStorage = Pick<
  Storage,
  'getItem' | 'setItem' | 'removeItem'
>

// An external store for useSyncExternalStore. The snapshot is held in
// memory: read from storage on first use and on sync(), and set by
// choose() whether or not storage accepts the write.
export function createThemeStore({
  storage,
  apply
}: {
  storage?: ThemeStorage
  apply: (choice: ThemeChoice) => void
}) {
  let choice: ThemeChoice | undefined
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
    getSnapshot(): ThemeChoice {
      choice ??= readThemeChoice(storage)
      return choice
    },
    choose(next: ThemeChoice) {
      choice = next
      storeThemeChoice(next, storage)
      apply(next)
      notify()
    },
    sync() {
      choice = readThemeChoice(storage)
      apply(choice)
      notify()
    }
  }
}
