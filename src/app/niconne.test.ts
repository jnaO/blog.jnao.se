import { describe, expect, it } from 'vitest'
import { readNiconne } from './niconne'

describe('readNiconne', () => {
  it('reads the bundled TrueType font', async () => {
    const data = await readNiconne()
    expect([...data.subarray(0, 4)]).toEqual([0, 1, 0, 0])
  })
})
