import {
  formatClock,
  parseClock,
  roundToMilliseconds
} from '@/lib/clock'

// The seconds in a clock text field, to whole milliseconds: 0 when blank, undefined when the text does not parse.
export const readClockField = (text: string) => {
  const trimmed = text.trim()
  if (!trimmed) return 0
  try {
    return roundToMilliseconds(parseClock(trimmed))
  } catch {
    return undefined
  }
}

// A clock text field's text for seconds: empty at 0.
export const clockFieldText = (seconds: number) =>
  seconds > 0 ? formatClock(seconds, 'floor') : ''
