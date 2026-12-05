import { formatPostDate } from '@/posts/date'
import { DEFAULT_LANG } from '@/posts/postFile'

// A contenteditable's innerText as one trimmed line.
export const singleLine = (text: string) =>
  text.replace(/[ \t]*\r?\n[ \t]*/g, ' ').trim()

// The dateline in the post's language; English while the typed tag is one Intl rejects.
export const datelineText = (
  date: string,
  lang: string
) => {
  try {
    return formatPostDate(date, lang)
  } catch {
    return formatPostDate(date, DEFAULT_LANG)
  }
}
