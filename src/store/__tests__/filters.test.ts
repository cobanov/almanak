/** Date bounds in a link, which name whole days. */

import { describe, it, expect } from 'vitest'
import { filtersFromParams } from '../filters.ts'

const parse = (query: string) => filtersFromParams(new URLSearchParams(query))

describe('date bounds', () => {
  it('includes all of the last day', () => {
    const { from, to } = parse('from=2023-01-01&to=2023-12-31')
    expect(from).toBe(Date.UTC(2023, 0, 1))
    expect(to).toBe(Date.UTC(2024, 0, 1) - 1)
  })

  it('makes one day a day long, not empty', () => {
    const { from, to } = parse('from=2023-12-31&to=2023-12-31')
    expect(to! - from!).toBe(86_400_000 - 1)
  })

  it('leaves missing bounds open', () => {
    expect(parse('q=x')).toMatchObject({ from: null, to: null })
  })
})
