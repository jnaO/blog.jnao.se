import { readFile } from 'node:fs/promises'
import path from 'node:path'

export const readNiconne = () =>
  readFile(
    /* turbopackIgnore: true */ path.join(
      process.cwd(),
      'src/app/fonts/Niconne-Regular.ttf'
    )
  )
