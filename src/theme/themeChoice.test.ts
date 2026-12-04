import { describe, expect, it } from 'vitest'
import { PAPER } from './colours'
import {
  applyThemeChoice,
  parseThemeChoice,
  storeThemeChoice,
  THEME_CHOICES,
  THEME_KEY,
  themeScript
} from './themeChoice'

type FakeMeta = {
  media: string
  content: string
  getAttribute(name: string): string | null
  setAttribute(name: string, value: string): void
}

function fakeMeta(scheme: 'light' | 'dark'): FakeMeta {
  return {
    media: `(prefers-color-scheme: ${scheme})`,
    content: PAPER[scheme],
    getAttribute(name) {
      return name === 'media' ? this.media : null
    },
    setAttribute(name, value) {
      if (name === 'content') this.content = value
    }
  }
}

function fakeDocument(dataTheme?: string) {
  const attrs = new Map<string, string>()
  if (dataTheme) attrs.set('data-theme', dataTheme)
  const metas = [fakeMeta('light'), fakeMeta('dark')]
  return {
    attrs,
    metas,
    documentElement: {
      setAttribute: (k: string, v: string) =>
        attrs.set(k, v),
      removeAttribute: (k: string) => attrs.delete(k)
    },
    querySelectorAll: (selector: string) =>
      selector === 'meta[name="theme-color"]' ? metas : []
  }
}

function fakeStorage(value: string | null) {
  return {
    getItem: (k: string) => (k === THEME_KEY ? value : null)
  }
}

function runScript(
  stored: string | null,
  storage: unknown = fakeStorage(stored)
) {
  const doc = fakeDocument()
  new Function('localStorage', 'document', themeScript)(
    storage,
    doc
  )
  return doc
}

describe('parseThemeChoice', () => {
  it('reads light and dark', () => {
    expect(parseThemeChoice('light')).toBe('light')
    expect(parseThemeChoice('dark')).toBe('dark')
  })

  it('reads anything else as auto', () => {
    for (const raw of [
      null,
      undefined,
      '',
      'auto',
      'Dark',
      ' dark',
      'blue'
    ]) {
      expect(parseThemeChoice(raw)).toBe('auto')
    }
  })
})

describe('THEME_CHOICES', () => {
  it('is light, auto, dark in that order', () => {
    expect(THEME_CHOICES).toEqual(['light', 'auto', 'dark'])
  })
})

describe('themeScript', () => {
  it.each(['light', 'dark'] as const)(
    'sets data-theme and both theme-color metas for a stored %s',
    (theme) => {
      const doc = runScript(theme)
      expect(doc.attrs.get('data-theme')).toBe(theme)
      expect(doc.metas.map((m) => m.content)).toEqual([
        PAPER[theme],
        PAPER[theme]
      ])
    }
  )

  it.each([null, 'auto', 'blue'])(
    'leaves the document alone for a stored %s',
    (stored) => {
      const doc = runScript(stored)
      expect(doc.attrs.has('data-theme')).toBe(false)
      expect(doc.metas.map((m) => m.content)).toEqual([
        PAPER.light,
        PAPER.dark
      ])
    }
  )

  it('does not throw when localStorage throws', () => {
    const storage = {
      getItem() {
        throw new Error('SecurityError')
      }
    }
    expect(() => runScript(null, storage)).not.toThrow()
  })
})

describe('applyThemeChoice', () => {
  it.each(['light', 'dark'] as const)(
    'forces %s on the attribute and both metas',
    (theme) => {
      const doc = fakeDocument()
      applyThemeChoice(theme, doc as unknown as Document)
      expect(doc.attrs.get('data-theme')).toBe(theme)
      expect(doc.metas.map((m) => m.content)).toEqual([
        PAPER[theme],
        PAPER[theme]
      ])
    }
  )

  it('auto removes the attribute and restores each meta to its media', () => {
    const doc = fakeDocument('dark')
    applyThemeChoice('dark', doc as unknown as Document)
    applyThemeChoice('auto', doc as unknown as Document)
    expect(doc.attrs.has('data-theme')).toBe(false)
    expect(doc.metas.map((m) => m.content)).toEqual([
      PAPER.light,
      PAPER.dark
    ])
  })

  it.each(['light', 'dark', null, 'blue'])(
    'leaves the document as themeScript does for a stored %s',
    (stored) => {
      const doc = fakeDocument()
      applyThemeChoice(
        parseThemeChoice(stored),
        doc as unknown as Document
      )
      const scripted = runScript(stored)
      expect([...doc.attrs]).toEqual([...scripted.attrs])
      expect(doc.metas.map((m) => m.content)).toEqual(
        scripted.metas.map((m) => m.content)
      )
    }
  )
})

describe('storeThemeChoice', () => {
  function storage() {
    const items = new Map<string, string>([
      [THEME_KEY, 'dark']
    ])
    return {
      items,
      setItem: (k: string, v: string) => items.set(k, v),
      removeItem: (k: string) => items.delete(k)
    }
  }

  it.each(['light', 'dark'] as const)(
    'stores %s',
    (theme) => {
      const s = storage()
      storeThemeChoice(theme, s)
      expect([...s.items]).toEqual([[THEME_KEY, theme]])
    }
  )

  it('removes the key for auto', () => {
    const s = storage()
    storeThemeChoice('auto', s)
    expect(s.items.size).toBe(0)
  })
})
