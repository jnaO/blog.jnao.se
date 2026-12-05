import { describe, expect, it } from 'vitest'
import {
  formatClock,
  parseClock,
  roundToMilliseconds
} from './clock.ts'

describe('parseClock', () => {
  it('reads m:ss and seconds', () => {
    expect(parseClock('0:58')).toBe(58)
    expect(parseClock('1:42')).toBe(102)
    expect(parseClock('1:02:03')).toBe(3723)
    expect(parseClock('7')).toBe(7)
    expect(parseClock('0:01.5')).toBe(1.5)
  })
  it('rejects anything else', () => {
    for (const bad of [
      '',
      'a',
      '1:60',
      '1:60:00',
      '-1',
      '1:',
      '1:2:3:4'
    ])
      expect(() => parseClock(bad)).toThrow()
  })
})

describe('formatClock', () => {
  it('writes m:ss, and h:mm:ss from one hour', () => {
    expect(formatClock(58, 'floor')).toBe('0:58')
    expect(formatClock(102, 'floor')).toBe('1:42')
    expect(formatClock(3723, 'floor')).toBe('1:02:03')
  })
  it('keeps milliseconds and rounds in the given direction', () => {
    expect(formatClock(1.5, 'floor')).toBe('0:01.5')
    expect(formatClock(1.0004, 'floor')).toBe('0:01')
    expect(formatClock(1.0004, 'ceil')).toBe('0:01.001')
  })
})

describe('roundToMilliseconds', () => {
  it('rounds to whole milliseconds', () => {
    expect(roundToMilliseconds(0.0004)).toBe(0)
    expect(roundToMilliseconds(0.0006)).toBe(0.001)
    expect(roundToMilliseconds(67)).toBe(67)
  })
})
