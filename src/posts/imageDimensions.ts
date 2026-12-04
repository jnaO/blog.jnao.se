import path from 'node:path'
import type { JSONContent } from '@tiptap/core'
import { imageSizeFromFile } from 'image-size/fromFile'
import type { PostMeta } from './postFile'

type Size = { width: number; height: number }

// EXIF orientations 5–8 rotate the image a quarter turn.
export const orientedSize = ({
  width,
  height,
  orientation
}: Size & { orientation?: number }): Size =>
  orientation !== undefined &&
  orientation >= 5 &&
  orientation <= 8
    ? { width: height, height: width }
    : { width, height }

// The URL path of `src`: query and fragment removed, percent-encoding decoded. Undefined when the encoding is malformed.
const urlPath = (src: string) => {
  try {
    return decodeURIComponent(
      src.replace(/[?#][\s\S]*$/, '')
    )
  } catch {
    return undefined
  }
}

const resolveInPublic = (
  publicDir: string,
  src: string
): string | undefined => {
  if (!src.startsWith('/') || src.startsWith('//')) {
    return undefined
  }
  const root = path.resolve(publicDir)
  const file = path.join(root, src)
  return file.startsWith(`${root}${path.sep}`)
    ? file
    : undefined
}

type Context = { slug: string; publicDir: string }

const measure = async (
  src: string,
  { slug, publicDir }: Context
): Promise<Size> => {
  const fail = (problem: string): never => {
    throw new Error(
      `Post "${slug}": image ${src} ${problem}`
    )
  }
  const decoded = urlPath(src)
  if (decoded === undefined) {
    return fail('is not valid percent-encoding')
  }
  const file = resolveInPublic(publicDir, decoded)
  if (!file) {
    return fail(
      'must be a root-relative path inside public/'
    )
  }
  try {
    return orientedSize(await imageSizeFromFile(file))
  } catch (error) {
    return fail(`could not be measured (${String(error)})`)
  }
}

const measureNode = async (
  node: JSONContent,
  context: Context
): Promise<JSONContent> => {
  const measured: JSONContent =
    node.type === 'figure'
      ? {
          ...node,
          attrs: {
            ...node.attrs,
            ...(await measure(
              String(node.attrs?.src),
              context
            ))
          }
        }
      : { ...node }
  if (node.content) {
    measured.content = await Promise.all(
      node.content.map((child) =>
        measureNode(child, context)
      )
    )
  }
  return measured
}

// Returns a copy of meta with width/height set on meta.image.
export const measureLeadImage = async (
  meta: PostMeta,
  publicDir: string
): Promise<PostMeta> => {
  const { image } = meta
  if (!image) return meta
  const size = await measure(image.src, {
    slug: meta.slug,
    publicDir
  })
  return { ...meta, image: { ...image, ...size } }
}

// Returns copies of meta and doc with width/height set on meta.image and every figure node.
export const measurePostImages = async (
  meta: PostMeta,
  doc: JSONContent,
  publicDir: string
): Promise<{ meta: PostMeta; doc: JSONContent }> => {
  const [measuredMeta, measuredDoc] = await Promise.all([
    measureLeadImage(meta, publicDir),
    measureNode(doc, { slug: meta.slug, publicDir })
  ])
  return { meta: measuredMeta, doc: measuredDoc }
}
