export const jsonError = (status: number, error: string) =>
  Response.json({ error }, { status })

export const postNotFound = () =>
  jsonError(
    404,
    'This post no longer exists. Reload the admin.'
  )

const mediaType = (request: Request) =>
  (request.headers.get('content-type') ?? '')
    .split(';')[0]
    .trim()
    .toLowerCase()

export type JsonBody =
  | { ok: true; body: unknown }
  | { ok: false; response: Response }

export const readJsonBody = async (
  request: Request
): Promise<JsonBody> => {
  if (mediaType(request) !== 'application/json') {
    return {
      ok: false,
      response: jsonError(415, 'Send the request as JSON.')
    }
  }
  try {
    return { ok: true, body: await request.json() }
  } catch {
    return {
      ok: false,
      response: jsonError(
        400,
        'The request body is not valid JSON.'
      )
    }
  }
}
