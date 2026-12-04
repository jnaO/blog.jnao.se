import { describe, expect, it } from 'vitest'
import { lightColours } from '@/theme/colours'
import settings from './settings.json'

describe('print settings', () => {
  it('prints with the light theme paper and ink, in both themes', () => {
    expect(settings.paper).toBe(lightColours.paper)
    expect(settings.ink).toBe(lightColours.ink)
  })
})
