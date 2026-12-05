export const jsonError = (status: number, error: string) =>
  Response.json({ error }, { status })
