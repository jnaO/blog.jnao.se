export const NEW_POST_OFFLINE =
  "Couldn't create the post. Check that next dev is running, then try again."

export type NewPostResult =
  | { slug: string }
  | { error: string }

export type Fetcher = (
  url: string,
  init: RequestInit
) => Promise<Response>

export const submitNewPost = async (
  title: string,
  fetcher: Fetcher = fetch
): Promise<NewPostResult> => {
  try {
    const response = await fetcher('/admin/api/posts', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title })
    })
    const body = (await response.json()) as {
      slug?: unknown
      error?: unknown
    }
    if (response.status === 201) {
      if (typeof body.slug === 'string') {
        return { slug: body.slug }
      }
    } else if (typeof body.error === 'string') {
      return { error: body.error }
    }
  } catch {
    // Network failure or a body that is not JSON.
  }
  return { error: NEW_POST_OFFLINE }
}
