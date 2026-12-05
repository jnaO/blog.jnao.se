import {
  PHASE_DEVELOPMENT_SERVER,
  PHASE_PRODUCTION_BUILD,
  PHASE_PRODUCTION_SERVER
} from 'next/constants'
import { describe, expect, it } from 'vitest'
import nextConfig from '../next.config'

const BASE = ['tsx', 'ts', 'jsx', 'js']

describe('next.config pageExtensions', () => {
  it('adds the dev-only extensions under next dev', () => {
    expect(
      nextConfig(PHASE_DEVELOPMENT_SERVER).pageExtensions
    ).toEqual([...BASE, 'dev.tsx', 'dev.ts'])
  })

  it.each([
    PHASE_PRODUCTION_BUILD,
    PHASE_PRODUCTION_SERVER
  ])('has only the default extensions in %s', (phase) => {
    expect(nextConfig(phase).pageExtensions).toEqual(BASE)
  })

  it('keeps the other settings in every phase', () => {
    for (const phase of [
      PHASE_DEVELOPMENT_SERVER,
      PHASE_PRODUCTION_BUILD
    ]) {
      const config = nextConfig(phase)
      expect(config.allowedDevOrigins).toEqual([
        '192.168.*.*',
        '10.*.*.*',
        '172.*.*.*'
      ])
      expect(config.experimental).toEqual({
        agentUpgrade: false
      })
      expect(config.headers).toBeTypeOf('function')
    }
  })
})
