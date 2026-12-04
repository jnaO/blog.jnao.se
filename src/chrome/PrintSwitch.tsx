'use client'

import {
  useEffect,
  useLayoutEffect,
  useSyncExternalStore
} from 'react'
import {
  applyPrintChoice,
  PRINT_KEY
} from '@/print/printChoice'
import {
  getPrintServerSnapshot,
  printStore
} from '@/print/printStore'
import styles from './PrintSwitch.module.scss'

function onStorage(event: StorageEvent) {
  if (event.key === PRINT_KEY || event.key === null)
    printStore.sync()
}

const LABEL = 'Newspaper print'

export function PrintSwitch() {
  const current = useSyncExternalStore(
    printStore.subscribe,
    printStore.getSnapshot,
    getPrintServerSnapshot
  )

  useLayoutEffect(() => {
    applyPrintChoice(printStore.getSnapshot())
  }, [])

  useEffect(() => {
    window.addEventListener('storage', onStorage)
    return () =>
      window.removeEventListener('storage', onStorage)
  }, [])

  return (
    <button
      type="button"
      className={styles.switch}
      aria-pressed={current === 'on'}
      aria-label={LABEL}
      title={LABEL}
      onClick={() =>
        printStore.choose(current === 'on' ? 'off' : 'on')
      }
    >
      <svg
        viewBox="0 0 16 16"
        width="16"
        height="16"
        fill="currentColor"
        aria-hidden="true"
      >
        <circle cx="3" cy="3" r="2.1" />
        <circle cx="8" cy="3" r="1.7" />
        <circle cx="13" cy="3" r="1.2" />
        <circle cx="3" cy="8" r="1.7" />
        <circle cx="8" cy="8" r="1.2" />
        <circle cx="13" cy="8" r="0.8" />
        <circle cx="3" cy="13" r="1.2" />
        <circle cx="8" cy="13" r="0.8" />
        <circle cx="13" cy="13" r="0.5" />
      </svg>
    </button>
  )
}
