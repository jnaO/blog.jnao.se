import styles from './ExpandButton.module.scss'
import { Glyph } from './Glyph'

export type ExpandKind = 'image' | 'video'

export const expandLabel = (
  kind: ExpandKind,
  alt: string | undefined
) => {
  const open =
    kind === 'image' ? 'Open image' : 'Open video'
  return alt ? `${open}: ${alt}` : open
}

// The corner button that opens the viewer. Its parent must be
// positioned; it shows while the parent is hovered on a fine pointer,
// and always on touch. LightboxProvider returns focus to
// [data-expand] on close.
export function ExpandButton({
  label,
  onClick
}: {
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className={styles.expand}
      aria-label={label}
      data-expand=""
      onClick={onClick}
    >
      <Glyph name="expand" />
    </button>
  )
}
