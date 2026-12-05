import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EditorBar, scrollMargin } from './EditorBar'
import type { SaveStatus } from './useSave'

const saveButton = (status: SaveStatus, dirty: boolean) => {
  const html = renderToStaticMarkup(
    createElement(EditorBar, {
      status,
      dirty,
      onSave: () => undefined
    })
  )
  const match = /<button[^>]*>Save<\/button>/.exec(html)
  if (!match) throw new Error(`No Save button in ${html}`)
  return match[0]
}

describe('EditorBar Save button', () => {
  it.each<[string, SaveStatus]>([
    ['on load', { kind: 'idle' }],
    ['after a save', { kind: 'saved' }]
  ])(
    'is disabled with nothing to save %s',
    (_when, status) => {
      expect(saveButton(status, false)).toContain(
        'disabled=""'
      )
    }
  )

  it.each<[string, SaveStatus]>([
    ['with unsaved changes', { kind: 'idle' }],
    [
      'after a failed save',
      { kind: 'error', message: 'Server says no.' }
    ]
  ])('is enabled %s', (_when, status) => {
    expect(saveButton(status, true)).not.toContain(
      'disabled'
    )
  })

  it('is disabled while saving', () => {
    expect(saveButton({ kind: 'saving' }, true)).toContain(
      'disabled=""'
    )
  })
})

describe('scrollMargin', () => {
  it('keeps the caret 32px clear of the bar, however tall', () => {
    expect(scrollMargin(49)).toEqual({
      top: 64,
      bottom: 81,
      left: 0,
      right: 0
    })
    expect(scrollMargin(150).bottom).toBe(182)
  })
})
