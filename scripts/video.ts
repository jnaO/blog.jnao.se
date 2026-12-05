import { existsSync } from 'node:fs'
import path from 'node:path'
import { parseCommand } from '../src/video/cli.ts'
import {
  publishVideo,
  replacePoster
} from '../src/video/publishVideo.ts'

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

  let shown = -1
  const result = await publishVideo({
    ...command,
    onProgress: (fraction) => {
      const percent = Math.floor(fraction * 100)
      if (percent === shown) return
      shown = percent
      process.stdout.write(`\rencoding ${percent}%`)
    }
  })
  process.stdout.write('\n')
  console.log(`src:      ${result.src}`)
  console.log(`poster:   ${result.poster}`)
  console.log(`size:     ${result.width}×${result.height}`)
  console.log(`duration: ${result.duration.toFixed(1)} s`)
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : error
  )
  process.exit(1)
})
