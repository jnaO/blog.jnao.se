import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { jsonError } from './responses'

export type GateInput = {
  nodeEnv: string | undefined
  method: string
  host: string | null
  origin: string | null
}

export type GateResult = 'ok' | 'not-found' | 'forbidden'

// Host and Origin are client-sent: a non-browser client on the LAN can send loopback values and pass the gate.
const LOOPBACK_HOST =
  /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/
const SAFE_METHODS = new Set(['GET', 'HEAD'])

export const adminGate = ({
  nodeEnv,
  method,
  host,
  origin
}: GateInput): GateResult => {
  if (nodeEnv !== 'development') return 'not-found'
  if (host === null || !LOOPBACK_HOST.test(host)) {
    return 'forbidden'
  }
  if (SAFE_METHODS.has(method)) return 'ok'
  return origin === `http://${host}` ? 'ok' : 'forbidden'
}

export const guardAdminRequest = (
  request: Request
): Response | undefined => {
  const result = adminGate({
    nodeEnv: process.env.NODE_ENV,
    method: request.method,
    host: request.headers.get('host'),
    origin: request.headers.get('origin')
  })
  if (result === 'not-found') {
    return jsonError(404, 'Not found.')
  }
  if (result === 'forbidden') {
    return jsonError(
      403,
      'Open the admin at localhost in a browser on this computer, and make changes from its page.'
    )
  }
  return undefined
}

export const guardAdminPage = async () => {
  const requestHeaders = await headers()
  const result = adminGate({
    nodeEnv: process.env.NODE_ENV,
    method: 'GET',
    host: requestHeaders.get('host'),
    origin: requestHeaders.get('origin')
  })
  if (result !== 'ok') notFound()
}
