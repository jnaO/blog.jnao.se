import { guardAdminRequest } from '@/admin/gate'
import { savePost } from '@/admin/postWrites'
import { jsonError, readJsonBody } from '@/admin/responses'

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const denied = guardAdminRequest(request)
  if (denied) return denied
  const json = await readJsonBody(request)
  if (!json.ok) return json.response
  const { slug } = await params
  const result = await savePost(slug, json.body)
  if (result.ok) return new Response(null, { status: 204 })
  if (result.error === 'not-found') {
    return jsonError(
      404,
      'This post no longer exists. Reload the admin.'
    )
  }
  return jsonError(400, result.message)
}
