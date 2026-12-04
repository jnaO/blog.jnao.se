import type { NextConfig } from 'next'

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
  }
}

export default nextConfig
