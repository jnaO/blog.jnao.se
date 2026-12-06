import { describe, expect, it } from 'vitest'
import { leavePrompt, navigatesAway } from './leaveGuard'

const here = 'http://localhost:3000/admin/sample'

const click = (
  href: string | null,
  extra: Partial<Parameters<typeof navigatesAway>[0]> = {}
) => ({
  href,
  target: '',
  download: false,
  button: 0,
  modified: false,
  defaultPrevented: false,
  ...extra
})

describe('navigatesAway', () => {
  it.each([
    '/sample',
    '/',
    '/admin',
    'http://localhost:3000/admin/other'
  ])('is true for a same-origin link to %s', (href) => {
    expect(navigatesAway(click(href), here)).toBe(true)
  })

  it.each([
    ['a hash on this page', '#fn-1'],
    ['this page with a hash', '/admin/sample#x'],
    ['another origin', 'https://jnao.se/'],
    ['no href', null],
    ['a mailto link', 'mailto:a@b.c']
  ])('is false for %s', (_name, href) => {
    expect(navigatesAway(click(href), here)).toBe(false)
  })

  it.each([
    ['a new tab', { target: '_blank' }],
    ['a download', { download: true }],
    ['a middle click', { button: 1 }],
    ['a modified click', { modified: true }],
    ['a prevented click', { defaultPrevented: true }]
  ])('is false for %s', (_name, extra) => {
    expect(
      navigatesAway(click('/sample', extra), here)
    ).toBe(false)
  })
})

describe('leavePrompt', () => {
  it('is undefined with nothing to lose', () => {
    expect(
      leavePrompt({ dirty: false, publishing: false })
    ).toBeUndefined()
  })

  it('warns about unsaved changes', () => {
    expect(
      leavePrompt({ dirty: true, publishing: false })
    ).toBe(
      'This post has unsaved changes. Leave without saving?'
    )
  })

  it.each([true, false])(
    'says a clip still publishing will finish but not be in the post (dirty: %s)',
    (dirty) => {
      expect(leavePrompt({ dirty, publishing: true })).toBe(
        "A clip is still being published. If you leave, it will finish uploading but won't be in the post. Leave anyway?"
      )
    }
  )
})
