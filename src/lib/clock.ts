const CLOCK = /^(?:(?:(\d+):)?(\d+):)?(\d+(?:\.\d+)?)$/

// Reads "7", "1:42" and "1:02:03", with optional fractional seconds, as seconds.
export const parseClock = (text: string) => {
  const match = CLOCK.exec(text)
  if (!match)
    throw new Error(`"${text}" is not a time like 1:42`)
  const [, hours, minutes, seconds] = match
  const clock = hours !== undefined || minutes !== undefined
  if (
    (clock && Number(seconds) >= 60) ||
    (hours !== undefined && Number(minutes) >= 60)
  )
    throw new Error(`"${text}" is not a time like 1:42`)
  return (
    Number(hours ?? 0) * 3600 +
    Number(minutes ?? 0) * 60 +
    Number(seconds)
  )
}

const MICROSECONDS = 1e6
const MS_PER_SECOND = 1000

// m:ss, or h:mm:ss from one hour, rounded to whole milliseconds in the given direction.
export const formatClock = (
  seconds: number,
  round: 'floor' | 'ceil'
) => {
  const micro = Math.round(seconds * MICROSECONDS)
  const ms = Math[round](micro / MS_PER_SECOND)
  const wholeSeconds = Math.floor(ms / MS_PER_SECOND)
  const fraction = String(ms % MS_PER_SECOND)
    .padStart(3, '0')
    .replace(/0+$/, '')
  const hours = Math.floor(wholeSeconds / 3600)
  const minutes = Math.floor((wholeSeconds % 3600) / 60)
  const rest = String(wholeSeconds % 60).padStart(2, '0')
  const tail = `${rest}${fraction ? `.${fraction}` : ''}`
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${tail}`
    : `${minutes}:${tail}`
}

export const roundToMilliseconds = (seconds: number) =>
  Math.round(seconds * MS_PER_SECOND) / MS_PER_SECOND
