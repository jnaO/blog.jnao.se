'use client'

import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useSyncExternalStore
} from 'react'
import { createChoiceStore } from '@/lib/choiceStore'
import {
  applyThemeChoice,
  readThemeChoice,
  storeThemeChoice,
  THEME_KEY,
  type ThemeChoice
} from '@/theme/themeChoice'
import styles from './ThemeSwitch.module.scss'

const store = createChoiceStore<ThemeChoice>({
  read: () => readThemeChoice(),
  write: (choice) => storeThemeChoice(choice),
  apply: (choice) => applyThemeChoice(choice)
})

const getServerSnapshot = (): ThemeChoice => 'auto'

function onStorage(event: StorageEvent) {
  if (event.key === THEME_KEY || event.key === null)
    store.sync()
}

const svg = {
  viewBox: '0 0 16 16',
  width: 16,
  height: 16,
  'aria-hidden': true
} as const

const OPTIONS: {
  choice: ThemeChoice
  label: string
  icon: ReactNode
}[] = [
  {
    choice: 'light',
    label: 'Light',
    icon: (
      <svg {...svg} fill="none" stroke="currentColor">
        <circle cx="8" cy="8" r="3" />
        <path
          strokeLinecap="round"
          d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3.05 3.05l1.06 1.06M11.89 11.89l1.06 1.06M3.05 12.95l1.06-1.06M11.89 4.11l1.06-1.06"
        />
      </svg>
    )
  },
  {
    choice: 'auto',
    label: 'Match system',
    icon: (
      <svg {...svg} fill="currentColor">
        <path d="M8 1.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13Zm0 1v11a5.5 5.5 0 0 0 0-11Z" />
      </svg>
    )
  },
  {
    choice: 'dark',
    label: 'Dark',
    icon: (
      <svg {...svg} fill="currentColor">
        <path d="M6.2 1.7a6.5 6.5 0 1 0 8.1 8.1A5.5 5.5 0 0 1 6.2 1.7Z" />
      </svg>
    )
  }
]

export function ThemeSwitch() {
  const current = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    getServerSnapshot
  )

  useLayoutEffect(() => {
    applyThemeChoice(store.getSnapshot())
  }, [])

  useEffect(() => {
    window.addEventListener('storage', onStorage)
    return () =>
      window.removeEventListener('storage', onStorage)
  }, [])

  return (
    <div
      role="group"
      aria-label="Colour theme"
      className={styles.switch}
    >
      {OPTIONS.map(({ choice, label, icon }) => (
        <button
          key={choice}
          type="button"
          className={styles[choice]}
          aria-pressed={current === choice}
          aria-label={label}
          title={label}
          onClick={() => store.choose(choice)}
        >
          {icon}
        </button>
      ))}
    </div>
  )
}
