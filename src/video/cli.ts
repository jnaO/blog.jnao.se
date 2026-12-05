import { isValidSlug } from '../posts/postFile.ts'
import { parseClock } from './publishVideo.ts'

export type Command =
  | {
      kind: 'publish'
      input: string
      slug: string
      name: string
      posterAt?: number
    }
  | {
      kind: 'poster'
      input: string
      slug: string
      stem: string
      atSeconds: number
    }

export const USAGE = `Usage:
  pnpm video <original> <slug> <name> [--poster m:ss]
  pnpm video poster <original> <slug> <stem> <m:ss>`

const usage = (problem?: string) =>
  new Error(problem ? `${problem}\n${USAGE}` : USAGE)

const checkSlug = (slug: string) => {
  if (!isValidSlug(slug))
    throw usage(`"${slug}" is not a valid slug`)
}

const checkName = (name: string) => {
  if (!isValidSlug(name))
    throw usage(`"${name}" is not a valid name`)
}

const split = (argv: string[]) => {
  const positional: string[] = []
  let poster: string | undefined
  for (let index = 0; index < argv.length; index++) {
    const argument = argv[index]
    if (argument === '--poster') {
      const value = argv[++index]
      if (value === undefined)
        throw usage('--poster needs a time like 1:42')
      poster = value
    } else if (argument.startsWith('--')) {
      throw usage(`Unknown option ${argument}`)
    } else positional.push(argument)
  }
  return { positional, poster }
}

export const parseCommand = (argv: string[]): Command => {
  const { positional, poster } = split(argv)
  if (positional[0] === 'poster') {
    const [, input, slug, stem, time] = positional
    if (poster !== undefined)
      throw usage(
        '--poster applies to publishing; the poster command takes the time as its last argument'
      )
    if (positional.length !== 5) throw usage()
    checkSlug(slug)
    checkName(stem)
    return {
      kind: 'poster',
      input,
      slug,
      stem,
      atSeconds: parseClock(time)
    }
  }
  const [input, slug, name] = positional
  if (positional.length !== 3) throw usage()
  checkSlug(slug)
  checkName(name)
  return {
    kind: 'publish',
    input,
    slug,
    name,
    ...(poster === undefined
      ? {}
      : { posterAt: parseClock(poster) })
  }
}
