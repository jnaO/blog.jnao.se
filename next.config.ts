import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Dev server only.
  allowedDevOrigins: [
    '192.168.*.*',
    '10.*.*.*',
    '172.*.*.*'
  ]
}

export default nextConfig
