import type { NextConfig } from 'next'
import {
  negotiationHeaders,
  negotiationRewrites
} from './src/feeds/negotiation'

const nextConfig: NextConfig = {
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
  headers: async () => negotiationHeaders(),
  rewrites: async () => negotiationRewrites()
}

export default nextConfig
