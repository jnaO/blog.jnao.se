import Link from 'next/link'
import { AUTHOR_URL, SITE_NAME } from '@/constants'
import { ChromeBar } from './ChromeBar'
import styles from './Masthead.module.scss'
import { ThemeSwitch } from './ThemeSwitch'

export function Masthead() {
  return (
    <ChromeBar className={styles.bar}>
      <Link href="/" className={styles.name}>
        {SITE_NAME}
      </Link>
      <div className={styles.end}>
        <div className={styles.controls}>
          <ThemeSwitch />
        </div>
        <a href={AUTHOR_URL} className={styles.link}>
          jnao.se
        </a>
      </div>
    </ChromeBar>
  )
}
