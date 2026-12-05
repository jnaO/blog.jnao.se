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
      paper: '#fcfbf7',
      ink: '#161616',
      'ink-dim': '#5b5b5a',
      rule: '#cecdca',
      'code-bg': '#ecebe7'
    })
  })

  it('derives the dark palette', () => {
    expect(darkColours).toMatchObject({
      paper: '#222121',
      ink: '#cccbc9',
      'ink-dim': '#999897',
      rule: '#444343',
      'code-bg': '#2e2d2d'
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
      light: ['#0875a2', '#a01563', '#686113'],
      dark: ['#47b4e0', '#e054a1', '#ede14f']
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
      light: '#fcfbf7',
      dark: '#222121'
    })
  })

  it('names every token as a --light- and --dark- variable', () => {
    const vars = themeVariables()
    expect(Object.keys(vars).sort()).toStrictEqual(
      Object.keys(lightColours)
        .flatMap((k) => [`--dark-${k}`, `--light-${k}`])
        .sort()
    )
    expect(vars['--light-paper']).toBe('#fcfbf7')
    expect(vars['--dark-ink']).toBe('#cccbc9')
  })
})
