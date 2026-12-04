import { AUTHOR_URL } from '@/constants'
import { ChromeBar } from './ChromeBar'
import { HomeLink } from './HomeLink'
import styles from './Masthead.module.scss'
import { ThemeSwitch } from './ThemeSwitch'

export function Masthead() {
  return (
    <ChromeBar className={styles.bar}>
      <HomeLink className={styles.name} />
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
