import { describe, expect, it, vi } from 'vitest'
import {
  createPosterVersions,
  posterSrc
} from './posterVersions'

describe('createPosterVersions', () => {
  it('starts every poster at version 0', () => {
    expect(
      createPosterVersions().get('/images/a/b.jpg')
    ).toBe(0)
  })

  it('bumps one poster and notifies subscribers', () => {
    const versions = createPosterVersions()
    const listener = vi.fn()
    versions.subscribe(listener)
    versions.bump('/images/a/b.jpg')
    versions.bump('/images/a/b.jpg')
    expect(versions.get('/images/a/b.jpg')).toBe(2)
    expect(versions.get('/images/a/c.jpg')).toBe(0)
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('stops notifying after unsubscribe', () => {
    const versions = createPosterVersions()
    const listener = vi.fn()
    versions.subscribe(listener)()
    versions.bump('/images/a/b.jpg')
    expect(listener).not.toHaveBeenCalled()
  })
})

describe('posterSrc', () => {
  it('is the path at version 0', () => {
    expect(posterSrc('/images/a/b.jpg', 0)).toBe(
      '/images/a/b.jpg'
    )
  })

  it('adds the version as ?v=', () => {
    expect(posterSrc('/images/a/b.jpg', 3)).toBe(
      '/images/a/b.jpg?v=3'
    )
  })
})
