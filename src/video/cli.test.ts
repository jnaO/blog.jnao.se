import { describe, expect, it } from 'vitest'
import { parseCommand } from './cli.ts'

describe('parseCommand', () => {
  it('reads a publish command', () => {
    expect(
      parseCommand([
        '/in/punka.mp4',
        'santa-teresa',
        'punka'
      ])
    ).toEqual({
      kind: 'publish',
      input: '/in/punka.mp4',
      slug: 'santa-teresa',
      name: 'punka'
    })
  })

  it('reads --poster as seconds, before or after the arguments', () => {
    const expected = {
      kind: 'publish',
      input: 'a.mp4',
      slug: 'santa-teresa',
      name: 'punka',
      posterAt: 102
    }
    expect(
      parseCommand([
        'a.mp4',
        'santa-teresa',
        'punka',
        '--poster',
        '1:42'
      ])
    ).toEqual(expected)
    expect(
      parseCommand([
        '--poster',
        '1:42',
        'a.mp4',
        'santa-teresa',
        'punka'
      ])
    ).toEqual(expected)
  })

  it('reads a poster command', () => {
    expect(
      parseCommand([
        'poster',
        'a.mp4',
        'santa-teresa',
        'punka',
        '0:58'
      ])
    ).toEqual({
      kind: 'poster',
      input: 'a.mp4',
      slug: 'santa-teresa',
      stem: 'punka',
      atSeconds: 58
    })
  })

  it('rejects an invalid slug or name', () => {
    expect(() =>
      parseCommand(['a.mp4', 'Bad Slug', 'punka'])
    ).toThrow('slug')
    expect(() =>
      parseCommand(['a.mp4', 'santa-teresa', '../x'])
    ).toThrow('name')
    expect(() =>
      parseCommand([
        'poster',
        'a.mp4',
        'santa-teresa',
        'X',
        '1:00'
      ])
    ).toThrow('name')
  })

  it('rejects --poster on the poster command', () => {
    expect(() =>
      parseCommand([
        'poster',
        'a.mp4',
        'santa-teresa',
        'punka',
        '0:58',
        '--poster',
        '1:00'
      ])
    ).toThrow('--poster')
  })

  it('names --poster before counting the poster arguments', () => {
    expect(() =>
      parseCommand(['poster', 'a.mp4', '--poster', '1:00'])
    ).toThrow('--poster applies to publishing')
  })

  it('rejects missing arguments and unknown options', () => {
    expect(() => parseCommand([])).toThrow('Usage')
    expect(() =>
      parseCommand(['a.mp4', 'santa-teresa'])
    ).toThrow('Usage')
    expect(() =>
      parseCommand([
        'poster',
        'a.mp4',
        'santa-teresa',
        'punka'
      ])
    ).toThrow('Usage')
    expect(() =>
      parseCommand([
        'a.mp4',
        'santa-teresa',
        'punka',
        '--bogus'
      ])
    ).toThrow('--bogus')
    expect(() =>
      parseCommand([
        'a.mp4',
        'santa-teresa',
        'punka',
        '--poster'
      ])
    ).toThrow('--poster')
  })
})
