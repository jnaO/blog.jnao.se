import { describe, expect, it } from 'vitest'
import { getPostSummaries } from './loader'

describe('content/posts', () => {
  it('has no footnote marker in any summary', async () => {
    const summaries = await getPostSummaries({
      includeDrafts: true
    })
    expect(
      summaries.find(({ meta }) => meta.slug === 'new-york')
        ?.summary
    ).toBeDefined()
    for (const { meta, summary } of summaries) {
      expect(summary ?? '', meta.slug).not.toMatch(
        /\[\^?\w+\]/
      )
    }
  })
})
