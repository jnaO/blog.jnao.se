export type LinkClick = {
  href: string | null
  target: string
  download: boolean
  button: number
  modified: boolean
  defaultPrevented: boolean
}

// True when the click loads another page of this site in the current tab.
export const navigatesAway = (
  click: LinkClick,
  current: string
) => {
  if (
    click.href === null ||
    click.defaultPrevented ||
    click.button !== 0 ||
    click.modified ||
    click.download ||
    (click.target !== '' && click.target !== '_self')
  ) {
    return false
  }
  const from = new URL(current)
  const to = new URL(click.href, from)
  return (
    to.origin === from.origin &&
    (to.pathname !== from.pathname ||
      to.search !== from.search)
  )
}

export const linkClick = (
  event: MouseEvent
): LinkClick | undefined => {
  const anchor =
    event.target instanceof Element
      ? event.target.closest('a[href]')
      : null
  // Links inside the editor's contenteditable body do not navigate.
  if (
    !(anchor instanceof HTMLAnchorElement) ||
    anchor.isContentEditable
  ) {
    return undefined
  }
  return {
    href: anchor.getAttribute('href'),
    target: anchor.target,
    download: anchor.hasAttribute('download'),
    button: event.button,
    modified:
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey,
    defaultPrevented: event.defaultPrevented
  }
}
