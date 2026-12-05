// The derivation and constants of newspaper-image's
// apps/site/app/_tool/pageColours.ts.

const READABLE = 4.5
const DIM = 0.3
const RULE = 0.8
const CODE_TINT = 0.07
const HUE_TO_INK = [0.35, 0.5, 0.65, 0.8, 1]
// The dark theme's tuning. DARK_LIFT: how far the paper moves towards
// the text (0 to 1). DARK_DESATURATE: how far the text moves towards a
// grey of its own luminance (0 to 1). DARK_CONTRAST: the text's
// highest contrast on the paper, at least READABLE.
const DARK_LIFT = 0.05
const DARK_DESATURATE = 0.3
const DARK_CONTRAST = 10

// newspaper-image's DEFAULT_SETTINGS paper and ink.
const SOURCE = { paper: '#fcfbf7', ink: '#161616' }

// The CMYK plate inks of newspaper-image's print.
const PLATES = {
  cyan: '#00a8ed',
  magenta: '#eb148c',
  yellow: '#ffed0d'
} as const

export type Colours = {
  paper: string
  ink: string
  'ink-dim': string
  rule: string
  'code-bg': string
  cyan: string
  magenta: string
  yellow: string
}

// #rrggbb as sRGB channels, 0 to 1.
const hexToRgb = (hex: string) =>
  [1, 3, 5].map(
    (i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255
  )

const linear = (c: number) =>
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4

// WCAG 2 relative luminance.
const luminance = (hex: string) => {
  const [r, g, b] = hexToRgb(hex).map(linear)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

// WCAG 2 contrast ratio, 1 to 21.
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort(
    (x, y) => y - x
  )
  return (hi + 0.05) / (lo + 0.05)
}

// a moved towards b by t (0 to 1) in sRGB, as #rrggbb.
const mix = (a: string, b: string, t: number) => {
  const [ca, cb] = [hexToRgb(a), hexToRgb(b)]
  return `#${ca
    .map((c, i) =>
      Math.round((c + (cb[i] - c) * t) * 255)
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`
}

// The sRGB grey whose luminance equals hex's.
const grey = (hex: string) => {
  const l = luminance(hex)
  const c =
    l <= 0.0031308
      ? l * 12.92
      : 1.055 * l ** (1 / 2.4) - 0.055
  return mix('#000000', '#ffffff', c)
}

type Source = { paper: string; ink: string }

// The dark theme's paper and text: the lower-luminance of the source
// paper and ink is the paper, the other the text. Each softening step
// applies only while the text stays at 4.5:1 or better on the paper.
function darkSource(source: Source): Source {
  const [dark, raw] = (
    luminance(source.paper) <= luminance(source.ink)
      ? [source.paper, source.ink]
      : [source.ink, source.paper]
  ).map((c) => c.toLowerCase())
  const lifted = mix(dark, raw, DARK_LIFT)
  const paper =
    contrast(raw, lifted) >= READABLE ? lifted : dark
  const step = (text: string, next: string) =>
    contrast(next, paper) >= READABLE ? next : text
  const greyer = step(
    raw,
    mix(raw, grey(raw), DARK_DESATURATE)
  )
  // The text moved towards the paper in 1% steps until its contrast
  // is DARK_CONTRAST or lower.
  const softer =
    Array.from({ length: 101 }, (_, i) =>
      mix(greyer, paper, i / 100)
    ).find((c) => contrast(c, paper) <= DARK_CONTRAST) ??
    greyer
  return { paper, ink: step(greyer, softer) }
}

function pageColours(source: Source): Colours {
  const paper = source.paper.toLowerCase()
  const ink = source.ink.toLowerCase()
  const dim = mix(ink, paper, DIM)
  const tint = mix(paper, ink, CODE_TINT)
  // A plate ink moved towards the ink in steps until it reads on the
  // paper; the last step is the ink itself.
  const accent = (plate: string) =>
    HUE_TO_INK.map((t) => mix(plate, ink, t)).find(
      (c) => contrast(c, paper) >= READABLE
    ) ?? ink
  return {
    paper,
    ink,
    'ink-dim': contrast(dim, paper) >= READABLE ? dim : ink,
    rule: mix(ink, paper, RULE),
    'code-bg':
      contrast(ink, tint) >= READABLE ? tint : paper,
    cyan: accent(PLATES.cyan),
    magenta: accent(PLATES.magenta),
    yellow: accent(PLATES.yellow)
  }
}

export const lightColours = pageColours(SOURCE)
export const darkColours = pageColours(darkSource(SOURCE))

export const PAPER = {
  light: lightColours.paper,
  dark: darkColours.paper
}

// Every token as --light-<name> and --dark-<name>; globals.scss maps
// them onto --<name> with light-dark().
export function themeVariables(): Record<string, string> {
  return Object.fromEntries(
    (
      [
        ['light', lightColours],
        ['dark', darkColours]
      ] as const
    ).flatMap(([theme, colours]) =>
      Object.entries(colours).map(([k, v]) => [
        `--${theme}-${k}`,
        v
      ])
    )
  )
}
