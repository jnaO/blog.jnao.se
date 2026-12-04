import { describe, expect, it } from 'vitest'
import {
  contrast,
  darkColours,
  lightColours,
  PAPER,
  themeVariables
} from './colours'

const themes = {
  light: lightColours,
  dark: darkColours
}

describe('theme colours', () => {
  it('derives the light palette from the source paper and ink', () => {
    expect(lightColours).toMatchObject({
      paper: '#efeadf',
      ink: '#161616',
      'ink-dim': '#575652',
      rule: '#c4c0b7',
      'code-bg': '#e0dbd1'
    })
  })

  it('derives the dark palette', () => {
    expect(darkColours).toMatchObject({
      paper: '#212120',
      ink: '#cdcac3',
      'ink-dim': '#999792',
      rule: '#434341',
      'code-bg': '#2d2d2b'
    })
  })

  it('moves the plate accents towards the ink', () => {
    expect({
      light: [
        lightColours.cyan,
        lightColours.magenta,
        lightColours.yellow
      ],
      dark: [
        darkColours.cyan,
        darkColours.magenta,
        darkColours.yellow
      ]
    }).toStrictEqual({
      light: ['#0b5f82', '#a01563', '#686113'],
      dark: ['#48b4de', '#e1549f', '#eee14d']
    })
  })

  for (const [theme, colours] of Object.entries(themes)) {
    for (const token of [
      'ink',
      'ink-dim',
      'cyan',
      'magenta',
      'yellow'
    ] as const) {
      it(`${theme} ${token} reads at 4.5:1 or better on the paper`, () => {
        expect(
          contrast(colours[token], colours.paper)
        ).toBeGreaterThanOrEqual(4.5)
      })
    }
  }

  it('exports the light and dark paper', () => {
    expect(PAPER).toStrictEqual({
      light: '#efeadf',
      dark: '#212120'
    })
  })

  it('names every token as a --light- and --dark- variable', () => {
    const vars = themeVariables()
    expect(Object.keys(vars).sort()).toStrictEqual(
      Object.keys(lightColours)
        .flatMap((k) => [`--dark-${k}`, `--light-${k}`])
        .sort()
    )
    expect(vars['--light-paper']).toBe('#efeadf')
    expect(vars['--dark-ink']).toBe('#cdcac3')
  })
})
