import { describe, expect, it } from 'vitest'
import {
  clockFieldText,
  readClockField
} from './clockField'

describe('readClockField', () => {
  it.each([
    ['', 0],
    ['  ', 0],
    ['7', 7],
    ['0:58', 58],
    [' 1:02:03 ', 3723],
    ['0:01.2345', 1.235]
  ])('reads %j as %d', (text, seconds) => {
    expect(readClockField(text)).toBe(seconds)
  })

  it.each(['abc', '1:', '0:60', '-1', '1:2:3:4'])(
    'is undefined for %j',
    (text) => {
      expect(readClockField(text)).toBeUndefined()
    }
  )
})

describe('clockFieldText', () => {
  it('is empty at 0', () => {
    expect(clockFieldText(0)).toBe('')
  })

  it.each([
    [58, '0:58'],
    [61.5, '1:01.5'],
    [3723, '1:02:03']
  ])('writes %d as %j', (seconds, text) => {
    expect(clockFieldText(seconds)).toBe(text)
  })
})
