import styles from './ExpandButton.module.scss'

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
      <span className={styles.circle}>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M14 4h6v6M20 4l-6.5 6.5M10 20H4v-6M4 20l6.5-6.5" />
        </svg>
      </span>
    </button>
  )
}
