import { existsSync } from 'node:fs'
import path from 'node:path'
import { parseCommand } from '../src/video/cli.ts'
import {
  publishVideo,
  replacePoster
} from '../src/video/publishVideo.ts'

const STEP_TEXT = {
  poster: 'rendering the poster',
  upload: 'uploading'
} as const

let shown = -1
let progressOpen = false

const endProgressLine = () => {
  if (!progressOpen) return
  process.stdout.write('\n')
  progressOpen = false
}

const main = async () => {
  const command = parseCommand(process.argv.slice(2))
  const postFile = path.join(
    process.cwd(),
    'content/posts',
    `${command.slug}.md`
  )
  if (!existsSync(postFile))
    throw new Error(
      `No post at content/posts/${command.slug}.md`
    )

  if (command.kind === 'poster') {
    const poster = await replacePoster(command)
    console.log(`poster: ${poster}`)
    return
  }

  const result = await publishVideo({
    ...command,
    onStep: (step) => {
      endProgressLine()
      if (step === 'encode') {
        process.stdout.write('encoding')
        progressOpen = true
      } else console.log(STEP_TEXT[step])
    },
    onProgress: (fraction) => {
      const percent = Math.floor(fraction * 100)
      if (percent === shown) return
      shown = percent
      progressOpen = true
      process.stdout.write(`\rencoding ${percent}%`)
    }
  })
  endProgressLine()
  console.log(`src:      ${result.src}`)
  console.log(`poster:   ${result.poster}`)
  console.log(`size:     ${result.width}×${result.height}`)
  console.log(`duration: ${result.duration.toFixed(1)} s`)
}

main().catch((error: unknown) => {
  endProgressLine()
  console.error(
    error instanceof Error ? error.message : error
  )
  process.exit(1)
})
