import { PAPER } from './colours'

// localStorage key holding 'light' or 'dark'; auto is no key.
export const THEME_KEY = 'theme'

export const THEME_CHOICES = [
  'light',
  'auto',
  'dark'
] as const

export type ThemeChoice = (typeof THEME_CHOICES)[number]

const THEME_COLOR_METAS = 'meta[name="theme-color"]'

export function parseThemeChoice(
  raw: string | null | undefined
): ThemeChoice {
  return raw === 'light' || raw === 'dark' ? raw : 'auto'
}

// Sets <html data-theme> and the theme-color metas for a choice.
// Auto removes the attribute and gives each meta the paper of its
// own prefers-color-scheme media query.
export function applyThemeChoice(
  choice: ThemeChoice,
  doc: Document = document
) {
  const root = doc.documentElement
  if (choice === 'auto') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', choice)
  for (const meta of doc.querySelectorAll(
    THEME_COLOR_METAS
  )) {
    const scheme =
      choice !== 'auto'
        ? choice
        : meta.getAttribute('media')?.includes('dark')
          ? 'dark'
          : 'light'
    meta.setAttribute('content', PAPER[scheme])
  }
}

export function storeThemeChoice(
  choice: ThemeChoice,
  storage: Pick<
    Storage,
    'setItem' | 'removeItem'
  > = localStorage
) {
  if (choice === 'auto') storage.removeItem(THEME_KEY)
  else storage.setItem(THEME_KEY, choice)
}

// Inline <head> script for Document.tsx. For a stored light or dark
// it does what applyThemeChoice does; themeChoice.test.ts runs both.
export const themeScript = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
  THEME_KEY
)});if(t!=="light"&&t!=="dark")return;document.documentElement.setAttribute("data-theme",t);var c=t==="dark"?${JSON.stringify(
  PAPER.dark
)}:${JSON.stringify(PAPER.light)};document.querySelectorAll(${JSON.stringify(
  THEME_COLOR_METAS
)}).forEach(function(m){m.setAttribute("content",c)})}catch(e){}})()`
