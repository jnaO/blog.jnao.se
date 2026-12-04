import { describe, expect, it, vi } from 'vitest'
import {
  readThemeChoice,
  storeThemeChoice,
  THEME_KEY,
  type ThemeChoice
} from '@/theme/themeChoice'
import { createChoiceStore } from './choiceStore'

function blockedStorage() {
  const fail = () => {
    throw new Error('SecurityError')
  }
  return { getItem: fail, setItem: fail, removeItem: fail }
}

function memoryStorage(initial?: string) {
  const items = new Map<string, string>()
  if (initial) items.set(THEME_KEY, initial)
  return {
    items,
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => {
      items.set(k, v)
    },
    removeItem: (k: string) => {
      items.delete(k)
    }
  }
}

function setup(
  storage: ReturnType<
    typeof memoryStorage | typeof blockedStorage
  >
) {
  const applied: ThemeChoice[] = []
  const store = createChoiceStore<ThemeChoice>({
    read: () => readThemeChoice(storage),
    write: (choice) => storeThemeChoice(choice, storage),
    apply: (choice) => applied.push(choice)
  })
  const listener = vi.fn()
  store.subscribe(listener)
  return { store, applied, listener }
}

describe('createChoiceStore', () => {
  it('seeds the snapshot from storage', () => {
    expect(
      setup(memoryStorage('dark')).store.getSnapshot()
    ).toBe('dark')
  })

  it('stores, applies and notifies a choice', () => {
    const storage = memoryStorage()
    const { store, applied, listener } = setup(storage)
    store.choose('light')
    expect(store.getSnapshot()).toBe('light')
    expect(storage.items.get(THEME_KEY)).toBe('light')
    expect(applied).toEqual(['light'])
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it.each(['light', 'dark'] as const)(
    'reports %s as chosen when storage throws',
    (choice) => {
      const { store, applied, listener } = setup(
        blockedStorage()
      )
      expect(store.getSnapshot()).toBe('auto')
      store.choose(choice)
      expect(store.getSnapshot()).toBe(choice)
      expect(applied).toEqual([choice])
      expect(listener).toHaveBeenCalledTimes(1)
    }
  )

  it('returns the same snapshot until something changes', () => {
    const { store } = setup(memoryStorage('dark'))
    expect(store.getSnapshot()).toBe(store.getSnapshot())
  })

  it('re-reads, applies and notifies on sync', () => {
    const storage = memoryStorage('light')
    const { store, applied, listener } = setup(storage)
    expect(store.getSnapshot()).toBe('light')
    storage.items.set(THEME_KEY, 'dark')
    store.sync()
    expect(store.getSnapshot()).toBe('dark')
    expect(applied).toEqual(['dark'])
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('stops notifying after unsubscribe', () => {
    const { store } = setup(memoryStorage())
    const listener = vi.fn()
    const unsubscribe = store.subscribe(listener)
    unsubscribe()
    store.choose('dark')
    expect(listener).not.toHaveBeenCalled()
  })
})
