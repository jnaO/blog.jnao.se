import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import {
  postExists,
  resolveDirs,
  slugFromTitle,
  type WriteOptions
} from './postWrites'

// The long edge of an upload after resizing.
export const MAX_EDGE = 2400
export const MAX_UPLOAD_BYTES = 40 * 1024 * 1024

const MAX_STEM_LENGTH = 64
const MAX_NAME_ATTEMPTS = 1000

const EXTENSIONS = {
  jpeg: '.jpg',
  png: '.png',
  webp: '.webp'
} as const

type Format = keyof typeof EXTENSIONS

const isSupported = (format: unknown): format is Format =>
  typeof format === 'string' &&
  Object.hasOwn(EXTENSIONS, format)

export type Upload = { name: string; bytes: Uint8Array }

export type UploadResult =
  | { ok: true; src: string; width: number; height: number }
  | { ok: false; error: 'not-found' | 'unsupported' }

const readFormat = async (bytes: Uint8Array) => {
  try {
    return (await sharp(bytes).metadata()).format
  } catch {
    return undefined
  }
}

// sharp writes no EXIF, GPS included, unless keepExif, withExif or withMetadata is called.
const encode = (bytes: Uint8Array, format: Format) => {
  const pipeline = sharp(bytes).rotate().resize({
    width: MAX_EDGE,
    height: MAX_EDGE,
    fit: 'inside',
    withoutEnlargement: true
  })
  const encoded =
    format === 'jpeg'
      ? pipeline.jpeg({ quality: 85, mozjpeg: true })
      : format === 'webp'
        ? pipeline.webp({ quality: 85 })
        : pipeline.png()
  return encoded.toBuffer({ resolveWithObject: true })
}

const fileStem = (name: string) =>
  slugFromTitle(
    name
      .replace(/\.[^./\\]*$/, '')
      .slice(0, MAX_STEM_LENGTH)
  ) ?? 'image'

// Writes with the wx flag, adding -2, -3 … to the stem after EEXIST; returns the file name.
const writeUnique = async (
  dir: string,
  stem: string,
  extension: string,
  data: Buffer
) => {
  for (let n = 1; n <= MAX_NAME_ATTEMPTS; n++) {
    const file = `${n === 1 ? stem : `${stem}-${n}`}${extension}`
    try {
      await writeFile(path.join(dir, file), data, {
        flag: 'wx'
      })
      return file
    } catch (error) {
      if ((error as { code?: unknown }).code !== 'EEXIST') {
        throw error
      }
    }
  }
  throw new Error(
    `No free file name for ${stem}${extension}`
  )
}

export const saveUpload = async (
  slug: string,
  { name, bytes }: Upload,
  options: WriteOptions = {}
): Promise<UploadResult> => {
  const { postsDir, publicDir } = resolveDirs(options)
  if (!(await postExists(postsDir, slug))) {
    return { ok: false, error: 'not-found' }
  }
  const format = await readFormat(bytes)
  if (!isSupported(format)) {
    return { ok: false, error: 'unsupported' }
  }
  const { data, info } = await encode(bytes, format)
  const dir = path.join(publicDir, 'images', slug)
  await mkdir(dir, { recursive: true })
  const file = await writeUnique(
    dir,
    fileStem(name),
    EXTENSIONS[format],
    data
  )
  return {
    ok: true,
    src: `/images/${slug}/${file}`,
    width: info.width,
    height: info.height
  }
}
