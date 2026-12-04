import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Dev server only: lets phones on the local network load dev assets.
  allowedDevOrigins: ['192.168.*.*']
}

export default nextConfig
