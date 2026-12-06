import { describe, expect, it } from 'vitest'
import type { UploadResult } from './api'
import {
  createUploadQueue,
  shouldRefocus
} from './uploadQueue'

const file = (name: string) => ({ name }) as File

function setup() {
  const pending = new Map<
    string,
    (result: UploadResult) => void
  >()
  const inserted: string[] = []
  const errors: string[] = []
  const names: (string | undefined)[] = []
  let done = 0
  const queue = createUploadQueue({
    upload: (f) =>
      new Promise<UploadResult>((resolve) =>
        pending.set(f.name, resolve)
      ),
    insert: (pos, image) => {
      inserted.push(`${image.src}@${pos}`)
      return pos + 10
    },
    onFile: (name) => names.push(name),
    onError: (message) => errors.push(message),
    onDone: () => {
      done++
    },
    stopped: () => false
  })
  const finish = async (name: string, ok = true) => {
    pending.get(name)?.(
      ok
        ? { ok: true, src: `/${name}`, width: 1, height: 1 }
        : { ok: false, error: 'Too big' }
    )
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
  return {
    queue,
    finish,
    inserted,
    errors,
    names,
    done: () => done
  }
}

describe('createUploadQueue', () => {
  it('uploads files one after another and inserts each after the last', async () => {
    const t = setup()
    t.queue.add([file('a'), file('b')], 5)
    await t.finish('a')
    await t.finish('b')
    expect(t.inserted).toEqual(['/a@5', '/b@15'])
    expect(t.names).toEqual(['a', 'b', undefined])
    expect(t.done()).toBe(1)
  })

  it('queues files added during an upload and runs them after', async () => {
    const t = setup()
    t.queue.add([file('a')], 5)
    expect(t.queue.busy()).toBe(true)
    t.queue.add([file('b')], 40)
    await t.finish('a')
    await t.finish('b')
    expect(t.inserted).toEqual(['/a@5', '/b@40'])
    expect(t.done()).toBe(1)
    expect(t.queue.busy()).toBe(false)
  })

  it('maps every waiting position through an edit', async () => {
    const t = setup()
    t.queue.add([file('a')], 5)
    t.queue.add([file('b')], 40)
    t.queue.map((pos) => pos + 3)
    await t.finish('a')
    await t.finish('b')
    expect(t.inserted).toEqual(['/a@8', '/b@43'])
  })

  it('reports a failed file and goes on with the rest', async () => {
    const t = setup()
    t.queue.add([file('a'), file('b')], 5)
    await t.finish('a', false)
    await t.finish('b')
    expect(t.errors).toEqual(['a: Too big'])
    expect(t.inserted).toEqual(['/b@5'])
  })
})

describe('shouldRefocus', () => {
  const editorDom = {
    contains: (node: unknown) => node === inside
  } as unknown as Element
  const inside = {} as Element
  const body = {} as Element
  const field = {} as Element

  it('refocuses when the editor had focus and nothing else took it', () => {
    expect(shouldRefocus(true, body, editorDom, body)).toBe(
      true
    )
    expect(shouldRefocus(true, null, editorDom, body)).toBe(
      true
    )
    expect(
      shouldRefocus(true, inside, editorDom, body)
    ).toBe(true)
  })

  it('leaves focus where the writer moved it', () => {
    expect(
      shouldRefocus(true, field, editorDom, body)
    ).toBe(false)
  })

  it('does not refocus when the editor did not have focus', () => {
    expect(
      shouldRefocus(false, body, editorDom, body)
    ).toBe(false)
  })
})
