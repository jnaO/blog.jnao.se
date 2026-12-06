// Display-only versions of poster files replaced in this session, keyed by poster path; never written to node attrs.
export const createPosterVersions = () => {
  const versions = new Map<string, number>()
  const listeners = new Set<() => void>()
  return {
    get: (path: string) => versions.get(path) ?? 0,
    bump(path: string) {
      versions.set(path, (versions.get(path) ?? 0) + 1)
      for (const listener of listeners) listener()
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    }
  }
}

// The one store VideoView reads and useVideoUpload bumps.
export const posterVersions = createPosterVersions()

// The poster URL for a version: the path itself at 0.
export const posterSrc = (path: string, version: number) =>
  version > 0 ? `${path}?v=${version}` : path
