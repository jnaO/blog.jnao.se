// localStorage key holding 'light' or 'dark'; auto is no key.
export const THEME_KEY = 'theme'

export const THEME_CHOICES = [
  'light',
  'auto',
  'dark'
] as const

export type ThemeChoice = (typeof THEME_CHOICES)[number]

export function parseThemeChoice(
  raw: string | null | undefined
): ThemeChoice {
  return raw === 'light' || raw === 'dark' ? raw : 'auto'
}

// Sets <html data-theme>; auto removes it.
export function applyThemeChoice(
  choice: ThemeChoice,
  doc: Document = document
) {
  const root = doc.documentElement
  if (choice === 'auto') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', choice)
}

// Auto when storage is unavailable; reading window.localStorage
// throws where storage is blocked.
export function readThemeChoice(
  storage?: Pick<Storage, 'getItem'>
): ThemeChoice {
  try {
    return parseThemeChoice(
      (storage ?? localStorage).getItem(THEME_KEY)
    )
  } catch {
    return 'auto'
  }
}

export function storeThemeChoice(
  choice: ThemeChoice,
  storage?: Pick<Storage, 'setItem' | 'removeItem'>
) {
  try {
    const s = storage ?? localStorage
    if (choice === 'auto') s.removeItem(THEME_KEY)
    else s.setItem(THEME_KEY, choice)
  } catch {
    // Storage is blocked; the choice lasts until the page unloads.
  }
}

// Inline <head> script for Document.tsx. For a stored light or dark
// it does what applyThemeChoice does; themeChoice.test.ts runs both.
// The theme-color metas are left alone: React inserts a duplicate of
// any hoisted meta whose content changed before hydration.
export const themeScript = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
  THEME_KEY
)});if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`
