import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { NewPostForm } from './NewPostForm'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() })
}))

describe('NewPostForm', () => {
  const html = renderToStaticMarkup(
    createElement(NewPostForm)
  )

  it('labels the title field', () => {
    const id = html.match(/<label\b[^>]*for="([^"]+)"/)?.[1]
    expect(id).toBeTruthy()
    expect(html).toMatch(
      new RegExp(`<input\\b[^>]*id="${id}"[^>]*>`)
    )
    expect(html).toMatch(/<label\b[^>]*>Title<\/label>/)
  })

  it('has a required text field and a New post submit button', () => {
    expect(html).toMatch(/<input\b[^>]*type="text"/)
    expect(html).toMatch(/<input\b[^>]*required=""/)
    expect(html).toMatch(
      /<button\b[^>]*type="submit"[^>]*>New post<\/button>/
    )
  })

  it('shows no error before a submit', () => {
    expect(html).not.toContain('role="alert"')
  })
})
