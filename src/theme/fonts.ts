import {
  Libre_Caslon_Text,
  Libre_Franklin,
  Niconne
} from 'next/font/google'

// Libre Caslon Text and Libre Franklin use the families and options of
// newspaper-image's apps/site/app/_tool/typography.ts.

const libreCaslonText = Libre_Caslon_Text({
  subsets: ['latin'],
  weight: ['400', '700'],
  style: ['normal', 'italic'],
  variable: '--font-libre-caslon-text',
  display: 'swap'
})

// Niconne has weight 400 and no italic only.
const niconne = Niconne({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-niconne',
  display: 'swap'
})

const libreFranklin = Libre_Franklin({
  subsets: ['latin'],
  variable: '--font-libre-franklin',
  display: 'swap'
})

// The three families' variable classes, for <html>. globals.scss maps
// them onto --font-serif, --font-display and --font-sans.
export const fontVariables = [
  libreCaslonText.variable,
  niconne.variable,
  libreFranklin.variable
].join(' ')
