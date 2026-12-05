import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EditorBar } from './EditorBar'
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
