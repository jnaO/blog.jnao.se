// What a click inside the viewer's dialog landed on. Pure;
// Lightbox.tsx passes it the click's target.

export type DialogClick =
  | 'link'
  | 'image'
  | 'content'
  | 'background'

type Target = { closest(selectors: string): unknown } | null

export function dialogClick(target: Target): DialogClick {
  if (!target) return 'content'
  if (target.closest('a[href]')) return 'link'
  if (target.closest('img, video:not([controls])'))
    return 'image'
  if (target.closest('figcaption, button, video'))
    return 'content'
  return 'background'
}
