export const escapeMarkdown = (text: string) =>
  text.replace(/[\\[\]()*_`<>]/g, '\\$&')
