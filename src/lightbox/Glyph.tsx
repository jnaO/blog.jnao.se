// The viewer's button glyphs: 24-unit paths drawn with one stroke.
export const GLYPHS = {
  expand: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  collapse: 'M9 4v5H4M15 4v5h5M20 15h-5v5M4 15h5v5',
  previous: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  play: 'M7 4.5v15l12.5-7.5z'
} as const

export function Glyph({
  name
}: {
  name: keyof typeof GLYPHS
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={GLYPHS[name]} />
    </svg>
  )
}
