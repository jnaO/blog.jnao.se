import { guardAdminRequest } from '@/admin/gate'
import {
  MAX_UPLOAD_BYTES,
  saveUpload
} from '@/admin/images'
import { jsonError, postNotFound } from '@/admin/responses'

// Matches MAX_UPLOAD_BYTES in src/admin/images.ts.
const TOO_LARGE =
  'This image is over 40 MB. Export a smaller copy.'
const NO_FILE = 'Choose an image to upload.'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const denied = guardAdminRequest(request)
  if (denied) return denied
  const length = request.headers.get('content-length')
  if (length === null || !/^\d+$/.test(length)) {
    return jsonError(
      411,
      'Upload the image from the admin page, which sends its size.'
    )
  }
  if (Number(length) > MAX_UPLOAD_BYTES) {
    return jsonError(413, TOO_LARGE)
  }
  let file: FormDataEntryValue | null
  try {
    file = (await request.formData()).get('file')
  } catch {
    return jsonError(400, NO_FILE)
  }
  if (!(file instanceof File))
    return jsonError(400, NO_FILE)
  const { slug } = await params
  const result = await saveUpload(slug, {
    name: file.name,
    bytes: new Uint8Array(await file.arrayBuffer())
  })
  if (result.ok) {
    const { src, width, height } = result
    return Response.json(
      { src, width, height },
      { status: 201 }
    )
  }
  if (result.error === 'not-found') {
    return postNotFound()
  }
  return jsonError(415, 'Use a JPEG, PNG or WebP image.')
}
