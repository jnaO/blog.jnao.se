import { createSharedPrinter } from 'newspaper-image/core'

let held: ReturnType<typeof createSharedPrinter> | undefined

// Holds one printer with no image for the page's lifetime, so
// newspaper-image's shared WebGL2 context and shader stay open when
// the last print unmounts. False where no print can be made (no
// WebGL2). Client only.
export function keepPrintContextOpen(): boolean {
  if (held === undefined)
    held = createSharedPrinter(
      document.createElement('canvas')
    )
  return held !== null
}
