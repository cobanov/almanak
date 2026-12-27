/** Date bounds in a link, which name whole days where the reader is. */

import { describe, it, expect } from 'vitest'
import { filtersFromParams } from '../filters.ts'

const parse = (query: string) => filtersFromParams(new URLSearchParams(query))

describe('date bounds', () => {
  it('includes all of the last day', () => {
    const { from, to } = parse('from=2023-01-01&to=2023-12-31')
    expect(from).toBe(+new Date(2023, 0, 1))
    expect(to).toBe(+new Date(2024, 0, 1) - 1)
  })

  it('makes one day a day long, not empty', () => {
    const { from, to } = parse('from=2023-12-31&to=2023-12-31')
    expect(to! - from!).toBe(86_400_000 - 1)
  })

  it('counts days in UTC when the link says so', () => {
    expect(parse('from=2023-01-01&tz=utc').from).toBe(Date.UTC(2023, 0, 1))
  })

  it('leaves missing and unreadable bounds open', () => {
    expect(parse('q=x')).toMatchObject({ from: null, to: null })
    expect(parse('from=soon&to=')).toMatchObject({ from: null, to: null })
  })
})
