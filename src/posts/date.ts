// `date` is a YYYY-MM-DD calendar date, read and formatted as UTC midnight.
export const formatPostDate = (
  date: string,
  lang: string
) =>
  new Intl.DateTimeFormat(lang, {
    dateStyle: 'long',
    timeZone: 'UTC'
  }).format(new Date(`${date}T00:00:00Z`))
