import { AUTHOR_URL, FEED_PATH } from '@/constants'
import { ChromeBar } from './ChromeBar'
import { HomeLink } from './HomeLink'
import { JnaoMark } from './JnaoMark'
import styles from './Masthead.module.scss'
import { PrintSwitch } from './PrintSwitch'
import { ThemeSwitch } from './ThemeSwitch'

function FeedIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="currentColor"
      aria-hidden="true"
    >
      <circle cx="3" cy="13" r="2" />
      <path d="M1 6.5v2.25A6.25 6.25 0 0 1 7.25 15H9.5A8.5 8.5 0 0 0 1 6.5Z" />
      <path d="M1 1.5v2.25A11.25 11.25 0 0 1 12.25 15h2.25A13.5 13.5 0 0 0 1 1.5Z" />
    </svg>
  )
}

export function Masthead() {
  return (
    <ChromeBar className={styles.bar}>
      <HomeLink className={styles.name} />
      <div className={styles.end}>
        <div className={styles.controls}>
          <ThemeSwitch />
          <PrintSwitch />
        </div>
        <a
          href={FEED_PATH}
          className={styles.icon}
          aria-label="RSS feed"
          title="RSS feed"
        >
          <FeedIcon />
        </a>
        <a
          href={AUTHOR_URL}
          className={`${styles.icon} ${styles.mark}`}
          aria-label="jnao.se"
          target="_blank"
          rel="noopener noreferrer"
        >
          <JnaoMark />
        </a>
      </div>
    </ChromeBar>
  )
}
