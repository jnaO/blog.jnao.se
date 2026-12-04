import { describe, expect, it } from 'vitest'
import { headScript } from './headScript'

function run(items: Record<string, string>) {
  const attrs = new Map<string, string>()
  const doc = {
    documentElement: {
      setAttribute: (k: string, v: string) =>
        attrs.set(k, v),
      removeAttribute: (k: string) => attrs.delete(k)
    }
  }
  const storage = {
    getItem: (k: string) => items[k] ?? null
  }
  new Function('localStorage', 'document', headScript)(
    storage,
    doc
  )
  return Object.fromEntries(attrs)
}

describe('headScript', () => {
  it('applies the stored theme and print choices', () => {
    expect(run({ theme: 'dark', print: 'off' })).toEqual({
      'data-theme': 'dark',
      'data-print': 'off'
    })
  })

  it('applies the print choice with no stored theme', () => {
    expect(run({ print: 'off' })).toEqual({
      'data-print': 'off'
    })
  })
})
