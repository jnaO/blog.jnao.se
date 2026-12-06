import styles from './PrintedImage.module.scss'
import settings from './settings.json'

type Props = {
  src: string
  alt: string
  width?: number
  height?: number
  loading?: 'lazy' | 'eager'
  fetchPriority?: 'high' | 'low' | 'auto'
  // The paper layer's opacity, 0 to 1.
  paper: number
}

// NewspaperImage's root span and img with the same attributes and
// inline styles (newspaper-image 1.0.0, NewspaperImage.js), without
// its canvas; UnprintedImage.test.ts pins the copy. A paper layer
// covers the img and holds no GPU memory.
export function UnprintedImage({
  paper,
  src,
  alt,
  ...rest
}: Props) {
  return (
    <span
      style={{ position: 'relative', display: 'block' }}
    >
      {/* biome-ignore lint/performance/noImgElement: NewspaperImage renders a plain img */}
      <img
        {...rest}
        src={src}
        alt={alt}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: '50% 50%'
        }}
      />
      <span
        aria-hidden="true"
        className={styles.paper}
        style={{
          position: 'absolute',
          inset: 0,
          backgroundColor: settings.paper,
          opacity: paper
        }}
      />
    </span>
  )
}
