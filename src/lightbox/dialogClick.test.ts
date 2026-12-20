import { describe, expect, it } from 'vitest'
import { dialogClick } from './dialogClick'

// A target inside the elements matched by `inside` (selectors that
// closest() finds).
const target = (...inside: string[]) => ({
  closest: (selectors: string) =>
    selectors
      .split(',')
      .map((each) => each.trim())
      .some((each) => inside.includes(each))
      ? {}
      : null
})

describe('dialogClick', () => {
  it('is a link for a click inside an a[href], caption or not', () => {
    expect(
      dialogClick(target('a[href]', 'figcaption'))
    ).toBe('link')
    expect(dialogClick(target('a[href]'))).toBe('link')
  })

  it('is the image on the slide image', () => {
    expect(dialogClick(target('img'))).toBe('image')
  })

  it('is the image on a video poster with no controls', () => {
    expect(
      dialogClick(target('video', 'video:not([controls])'))
    ).toBe('image')
  })

  it('is content on the caption or a button', () => {
    expect(dialogClick(target('figcaption'))).toBe(
      'content'
    )
    expect(dialogClick(target('button'))).toBe('content')
    expect(dialogClick(target('video'))).toBe('content')
  })

  it('is background anywhere else', () => {
    expect(dialogClick(target())).toBe('background')
    expect(dialogClick(target('a'))).toBe('background')
  })

  it('is content for a target that is not an element', () => {
    expect(dialogClick(null)).toBe('content')
  })
})
