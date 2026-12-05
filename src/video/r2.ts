import { MEDIA_ORIGIN } from '../constants.ts'
import {
  CommandError,
  type Env,
  type RunOptions,
  type RunResult,
  runCommand
} from './run.ts'

export type R2Config = {
  accountId: string
  bucket: string
  accessKeyId: string
  secretAccessKey: string
}

export type RunFn = (
  command: string,
  args: string[],
  options?: RunOptions
) => Promise<RunResult>

const VARIABLES = [
  ['R2_ACCOUNT_ID', 'accountId'],
  ['R2_BUCKET', 'bucket'],
  ['R2_ACCESS_KEY_ID', 'accessKeyId'],
  ['R2_SECRET_ACCESS_KEY', 'secretAccessKey']
] as const

const CACHE_CONTROL = 'public, max-age=31536000, immutable'

export const readR2Env = (env: Env): R2Config => {
  const missing = VARIABLES.filter(
    ([name]) => !env[name]?.trim()
  ).map(([name]) => name)
  if (missing.length > 0)
    throw new Error(
      `Missing environment variable${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}`
    )
  const value = (name: string) =>
    (env[name] as string).trim()
  return {
    accountId: value('R2_ACCOUNT_ID'),
    bucket: value('R2_BUCKET'),
    accessKeyId: value('R2_ACCESS_KEY_ID'),
    secretAccessKey: value('R2_SECRET_ACCESS_KEY')
  }
}

export const objectKey = (slug: string, stem: string) =>
  `videos/${slug}/${stem}.mp4`

export const objectUrl = (slug: string, stem: string) =>
  `${MEDIA_ORIGIN}/${objectKey(slug, stem)}`

const endpointUrl = (r2: R2Config) =>
  `https://${r2.accountId}.r2.cloudflarestorage.com`

// The aws child sees the R2 credentials and no other AWS_ variable; both profile files are /dev/null.
export const awsEnv = (
  r2: R2Config,
  base: Env = process.env
): Env => {
  const kept = Object.fromEntries(
    Object.entries(base).filter(
      ([name]) => !name.startsWith('AWS_')
    )
  )
  return {
    ...kept,
    AWS_ACCESS_KEY_ID: r2.accessKeyId,
    AWS_SECRET_ACCESS_KEY: r2.secretAccessKey,
    AWS_REGION: 'auto',
    AWS_DEFAULT_REGION: 'auto',
    AWS_CONFIG_FILE: '/dev/null',
    AWS_SHARED_CREDENTIALS_FILE: '/dev/null',
    AWS_REQUEST_CHECKSUM_CALCULATION: 'when_required',
    AWS_RESPONSE_CHECKSUM_VALIDATION: 'when_required'
  }
}

export const headObjectArgs = (
  r2: R2Config,
  key: string
) => [
  's3api',
  'head-object',
  '--bucket',
  r2.bucket,
  '--key',
  key,
  '--endpoint-url',
  endpointUrl(r2),
  '--region',
  'auto'
]

export const uploadArgs = (
  r2: R2Config,
  file: string,
  key: string
) => [
  's3',
  'cp',
  file,
  `s3://${r2.bucket}/${key}`,
  '--endpoint-url',
  endpointUrl(r2),
  '--region',
  'auto',
  '--content-type',
  'video/mp4',
  '--cache-control',
  CACHE_CONTROL,
  '--only-show-errors'
]

const NOT_FOUND = /\(404\)|Not Found/

export const objectExists = async (
  r2: R2Config,
  key: string,
  run: RunFn = runCommand,
  base: Env = process.env
) => {
  const result = await run('aws', headObjectArgs(r2, key), {
    env: awsEnv(r2, base)
  })
  if (result.code === 0) return true
  if (NOT_FOUND.test(result.stderr)) return false
  throw new CommandError('aws s3api head-object', result)
}

export const uploadVideo = async (
  r2: R2Config,
  file: string,
  key: string,
  run: RunFn = runCommand,
  base: Env = process.env
) => {
  const result = await run(
    'aws',
    uploadArgs(r2, file, key),
    {
      env: awsEnv(r2, base)
    }
  )
  if (result.code !== 0)
    throw new CommandError('aws s3 cp', result)
}
