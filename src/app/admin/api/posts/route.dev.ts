import { guardAdminRequest } from '@/admin/gate'
import { createPost } from '@/admin/postWrites'
import { jsonError, readJsonBody } from '@/admin/responses'

const NO_SLUG =
  'Give the post a title with letters or numbers in it.'

export async function POST(request: Request) {
  const denied = guardAdminRequest(request)
  if (denied) return denied
  const json = await readJsonBody(request)
  if (!json.ok) return json.response
  const title = (json.body as { title?: unknown } | null)
    ?.title
  if (typeof title !== 'string') {
    return jsonError(400, NO_SLUG)
  }
  const result = await createPost(title)
  if (result.ok) {
    return Response.json(
      { slug: result.slug },
      { status: 201 }
    )
  }
  if (result.error === 'exists') {
    return jsonError(
      409,
      `There's already a post at /${result.slug}. Choose a different title.`
    )
  }
  return jsonError(400, NO_SLUG)
}
