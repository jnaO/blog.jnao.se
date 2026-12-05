import type { NextConfig } from 'next'
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants'
import { negotiationHeaders } from './src/feeds/negotiation'

const PAGE_EXTENSIONS = ['tsx', 'ts', 'jsx', 'js']
// page.dev.tsx and route.dev.ts files are routes only under next dev.
const DEV_PAGE_EXTENSIONS = ['dev.tsx', 'dev.ts']

const nextConfig = (phase: string): NextConfig => ({
  pageExtensions:
    phase === PHASE_DEVELOPMENT_SERVER
      ? [...PAGE_EXTENSIONS, ...DEV_PAGE_EXTENSIONS]
      : PAGE_EXTENSIONS,
  // Dev server only.
  allowedDevOrigins: [
    '192.168.*.*',
    '10.*.*.*',
    '172.*.*.*'
  ],
  experimental: {
    // When on, next dev writes an upgrade block into AGENTS.md.
    agentUpgrade: false
  },
  headers: async () => negotiationHeaders()
})

export default nextConfig
