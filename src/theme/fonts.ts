import {
  Instrument_Serif,
  Libre_Caslon_Text,
  Libre_Franklin
} from 'next/font/google'

// The families and options of newspaper-image's
// apps/site/app/_tool/typography.ts.

const libreCaslonText = Libre_Caslon_Text({
  subsets: ['latin'],
  weight: ['400', '700'],
  style: ['normal', 'italic'],
  variable: '--font-libre-caslon-text',
  display: 'swap'
})

// Instrument Serif has weight 400 only.
const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-instrument-serif',
  display: 'swap'
})

const libreFranklin = Libre_Franklin({
  subsets: ['latin'],
  variable: '--font-libre-franklin',
  display: 'swap'
})

// The three families' variable classes, for <html>. globals.scss maps
// them onto --font-serif, --font-condensed and --font-sans.
export const fontVariables = [
  libreCaslonText.variable,
  instrumentSerif.variable,
  libreFranklin.variable
].join(' ')
