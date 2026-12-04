import { describe, expect, it } from 'vitest'
import {
  applyPrintChoice,
  PRINT_KEY,
  parsePrintChoice,
  printScript,
  readPrintChoice,
  storePrintChoice
} from './printChoice'

function fakeDocument(dataPrint?: string) {
  const attrs = new Map<string, string>()
  if (dataPrint) attrs.set('data-print', dataPrint)
  return {
    attrs,
    documentElement: {
      setAttribute: (k: string, v: string) =>
        attrs.set(k, v),
      removeAttribute: (k: string) => attrs.delete(k)
    }
  }
}

function fakeStorage(value: string | null) {
  return {
    getItem: (k: string) => (k === PRINT_KEY ? value : null)
  }
}

function runScript(
  stored: string | null,
  storage: unknown = fakeStorage(stored)
) {
  const doc = fakeDocument()
  new Function('localStorage', 'document', printScript)(
    storage,
    doc
  )
  return doc
}

describe('parsePrintChoice', () => {
  it('reads off', () => {
    expect(parsePrintChoice('off')).toBe('off')
  })

  it('reads anything else as on', () => {
    for (const raw of [null, undefined, '', 'on', 'Off']) {
      expect(parsePrintChoice(raw)).toBe('on')
    }
  })
})

describe('printScript', () => {
  it('embeds the storage key as a plain string literal', () => {
    expect(PRINT_KEY).toMatch(/^[a-z]+$/)
    expect(printScript).toContain(
      `localStorage.getItem("${PRINT_KEY}")`
    )
    expect(printScript).not.toContain('JSON')
  })

  it('sets data-print="off" for a stored off', () => {
    expect([...runScript('off').attrs]).toEqual([
      ['data-print', 'off']
    ])
  })

  it.each([null, 'on', 'blue'])(
    'leaves the document alone for a stored %s',
    (stored) => {
      expect(runScript(stored).attrs.size).toBe(0)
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

describe('applyPrintChoice', () => {
  it('off sets data-print="off"', () => {
    const doc = fakeDocument()
    applyPrintChoice('off', doc as unknown as Document)
    expect([...doc.attrs]).toEqual([['data-print', 'off']])
  })

  it('on removes data-print', () => {
    const doc = fakeDocument('off')
    applyPrintChoice('on', doc as unknown as Document)
    expect(doc.attrs.size).toBe(0)
  })

  it.each(['off', 'on', null, 'blue'])(
    'leaves the document as printScript does for a stored %s',
    (stored) => {
      const doc = fakeDocument()
      applyPrintChoice(
        parsePrintChoice(stored),
        doc as unknown as Document
      )
      expect([...doc.attrs]).toEqual([
        ...runScript(stored).attrs
      ])
    }
  )
})

describe('storePrintChoice', () => {
  function storage(initial?: string) {
    const items = new Map<string, string>()
    if (initial) items.set(PRINT_KEY, initial)
    return {
      items,
      setItem: (k: string, v: string) => items.set(k, v),
      removeItem: (k: string) => items.delete(k)
    }
  }

  it('stores off', () => {
    const s = storage()
    storePrintChoice('off', s)
    expect([...s.items]).toEqual([[PRINT_KEY, 'off']])
  })

  it('removes the key for on', () => {
    const s = storage('off')
    storePrintChoice('on', s)
    expect(s.items.size).toBe(0)
  })

  it('does not throw when storage throws', () => {
    const blocked = {
      setItem() {
        throw new Error('QuotaExceededError')
      },
      removeItem() {
        throw new Error('SecurityError')
      }
    }
    expect(() =>
      storePrintChoice('off', blocked)
    ).not.toThrow()
    expect(() =>
      storePrintChoice('on', blocked)
    ).not.toThrow()
  })
})

describe('readPrintChoice', () => {
  it('parses the stored value', () => {
    expect(readPrintChoice(fakeStorage('off'))).toBe('off')
    expect(readPrintChoice(fakeStorage(null))).toBe('on')
  })

  it('is on when storage throws', () => {
    const storage = {
      getItem(): string | null {
        throw new Error('SecurityError')
      }
    }
    expect(readPrintChoice(storage)).toBe('on')
  })
})
