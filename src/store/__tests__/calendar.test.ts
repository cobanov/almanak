/**
 * Days as the reader lived them. Run in several timezones, including ones with
 * clock changes: `TZ=America/Los_Angeles npx vitest run`.
 */

import { describe, it, expect } from 'vitest'
import { bucketStart, bucketEnd, stepBucket, dayNumber, isoDay, parseIsoDay } from '../calendar.ts'

// A Wednesday, half past midnight: the day before, in UTC, east of Greenwich.
const at = +new Date(2023, 4, 17, 0, 30)

describe('buckets', () => {
  it('start where the local calendar says', () => {
    expect(bucketStart(at, 'year')).toBe(+new Date(2023, 0, 1))
    expect(bucketStart(at, 'month')).toBe(+new Date(2023, 4, 1))
    expect(bucketStart(at, 'week')).toBe(+new Date(2023, 4, 15)) // Monday
    expect(bucketStart(at, 'day')).toBe(+new Date(2023, 4, 17))
  })

  it('meet without a gap across a whole year, clock changes included', () => {
    for (const g of ['day', 'week', 'month'] as const) {
      let cursor = bucketStart(+new Date(2023, 0, 1), g)
      while (cursor < +new Date(2024, 0, 1)) {
        const end = bucketEnd(cursor, g)
        expect(end).toBeGreaterThan(cursor)
        expect(bucketStart(end - 1, g)).toBe(cursor)
        expect(stepBucket(end, g, -1)).toBe(cursor)
        cursor = end
      }
    }
  })
})

describe('days', () => {
  it('survive the trip through a link', () => {
    expect(isoDay(at)).toBe('2023-05-17')
    expect(parseIsoDay(isoDay(at))).toBe(bucketStart(at, 'day'))
  })

  it('are one apart when they are neighbours', () => {
    for (let d = 1; d < 366; d++) {
      expect(dayNumber(+new Date(2023, 0, d + 1)) - dayNumber(+new Date(2023, 0, d, 23, 59))).toBe(1)
    }
  })
})
