import { createSharedPrinter } from 'newspaper-image/core'

let held: ReturnType<typeof createSharedPrinter> | undefined

// Holds one image-less shared printer for the page's lifetime. False
// without WebGL2. Client only.
export function keepPrintContextOpen(): boolean {
  if (held === undefined)
    held = createSharedPrinter(
      document.createElement('canvas')
    )
  return held !== null
}
