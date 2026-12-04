import { printScript } from '@/print/printChoice'
import { themeScript } from '@/theme/themeChoice'

// The inline <head> script in Document.tsx: the stored theme and
// print choices, applied before paint.
export const headScript = `${themeScript};${printScript}`
