import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest'

const create = vi.fn()
vi.mock('newspaper-image/core', () => ({
  createSharedPrinter: create
}))

describe('keepPrintContextOpen', () => {
  beforeEach(() => {
    vi.resetModules()
    create.mockReset()
    vi.stubGlobal('document', {
      createElement: () => ({})
    })
  })

  it('holds one printer for the page and reports true', async () => {
    create.mockReturnValue({ dispose: vi.fn() })
    const { keepPrintContextOpen } = await import(
      './contextKeeper'
    )
    expect(keepPrintContextOpen()).toBe(true)
    expect(keepPrintContextOpen()).toBe(true)
    expect(create).toHaveBeenCalledTimes(1)
  })

  it('reports false, once, where no print can be made', async () => {
    create.mockReturnValue(null)
    const { keepPrintContextOpen } = await import(
      './contextKeeper'
    )
    expect(keepPrintContextOpen()).toBe(false)
    expect(keepPrintContextOpen()).toBe(false)
    expect(create).toHaveBeenCalledTimes(1)
  })
})
