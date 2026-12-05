import { spawn } from 'node:child_process'

export type Env = Record<string, string | undefined>

export type RunOptions = {
  env?: Env
  onStdoutLine?: (line: string) => void
}

export type RunResult = {
  code: number
  stdout: string
  stderr: string
}

const STDERR_TAIL = 2000
const TAIL_LINES = 5

// The last non-empty lines of stderr, at most STDERR_TAIL characters.
export const stderrTail = (stderr: string) =>
  stderr
    .split('\n')
    .filter((line) => line.trim())
    .slice(-TAIL_LINES)
    .join('\n')
    .slice(-STDERR_TAIL)

export class CommandError extends Error {
  readonly code: number
  readonly stderr: string
  constructor(command: string, result: RunResult) {
    super(
      `${command} exited with code ${result.code}: ${result.stderr.slice(-STDERR_TAIL).trim()}`
    )
    this.name = 'CommandError'
    this.code = result.code
    this.stderr = result.stderr
  }
}

// Resolves with the exit code, including a non-zero one.
export const runCommand = (
  command: string,
  args: string[],
  options: RunOptions = {}
) =>
  new Promise<RunResult>((resolve, reject) => {
    const child = spawn(command, args, {
      env: (options.env ??
        process.env) as NodeJS.ProcessEnv,
      stdio: ['ignore', 'pipe', 'pipe']
    })
    let stdout = ''
    let stderr = ''
    let pending = ''
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk: string) => {
      stdout += chunk
      if (!options.onStdoutLine) return
      pending += chunk
      const lines = pending.split('\n')
      pending = lines.pop() ?? ''
      for (const line of lines) options.onStdoutLine(line)
    })
    child.stderr.on('data', (chunk: string) => {
      stderr += chunk
    })
    child.on('error', reject)
    child.on('close', (code) => {
      if (pending) options.onStdoutLine?.(pending)
      resolve({ code: code ?? 1, stdout, stderr })
    })
  })

export const runChecked = async (
  command: string,
  args: string[],
  options: RunOptions = {}
) => {
  const result = await runCommand(command, args, options)
  if (result.code !== 0)
    throw new CommandError(command, result)
  return result
}
