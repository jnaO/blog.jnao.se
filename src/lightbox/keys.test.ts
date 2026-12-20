import { describe, expect, it } from 'vitest'
import { escapeAction, keyStep } from './keys'

// A target whose closest() matches the selector list's bare tag names.
const inside = (tag: string) => ({
  closest: (selectors: string) =>
    selectors
      .split(',')
      .map((each) => each.trim())
      .includes(tag)
      ? {}
      : null
})

const press = (
  key: string,
  extra: Partial<Parameters<typeof keyStep>[0]> = {}
) =>
  keyStep({
    key,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    target: inside('button'),
    ...extra
  })

describe('keyStep', () => {
  it('steps back on ArrowLeft and forward on ArrowRight', () => {
    expect(press('ArrowLeft')).toBe(-1)
    expect(press('ArrowRight')).toBe(1)
  })

  it('ignores other keys', () => {
    expect(press('ArrowUp')).toBe(0)
    expect(press('Enter')).toBe(0)
  })

  it('ignores an arrow with a modifier held', () => {
    for (const modifier of [
      'altKey',
      'ctrlKey',
      'metaKey',
      'shiftKey'
    ] as const)
      expect(
        press('ArrowRight', { [modifier]: true })
      ).toBe(0)
  })

  it('leaves an arrow to a focused video or form control', () => {
    for (const tag of [
      'video',
      'audio',
      'input',
      'select',
      'textarea'
    ])
      expect(
        press('ArrowLeft', { target: inside(tag) })
      ).toBe(0)
  })

  it('steps with no element target', () => {
    expect(press('ArrowRight', { target: null })).toBe(1)
  })
})

describe('escapeAction', () => {
  it('stops an active video', () => {
    expect(
      escapeAction({ repeat: false, videoActive: true })
    ).toBe('stop')
  })

  it('closes with no video active', () => {
    expect(
      escapeAction({ repeat: false, videoActive: false })
    ).toBe('close')
  })

  it('ignores a key repeat', () => {
    expect(
      escapeAction({ repeat: true, videoActive: true })
    ).toBe('ignore')
    expect(
      escapeAction({ repeat: true, videoActive: false })
    ).toBe('ignore')
  })
})
