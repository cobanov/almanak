/** Calendar days, in local time. Dates here are built locally for that reason. */

import { describe, it, expect } from 'vitest'
import { onThisDay, nearestDay, stepDay, parseDay, dayKey } from '../onThisDay.ts'
import type { Tweet } from '../../archive/types.ts'

const at = (id: string, ...date: [number, number, number, number?]) =>
  ({ id, at: new Date(...(date as [number, number, number])).getTime() }) as Tweet

const NEW_YEARS_EVE = { month: 11, day: 31 }

describe('onThisDay', () => {
  it('groups one day by year, newest year first and in the order it was lived', () => {
    const got = onThisDay([
      at('late', 2021, 11, 31, 23), at('early', 2021, 11, 31, 1),
      at('newer', 2023, 11, 31, 12), at('dayAfter', 2022, 0, 1, 0),
    ], NEW_YEARS_EVE)
    expect(got.map((y) => [y.year, y.tweets.map((t) => t.id)])).toEqual([
      [2023, ['newer']], [2021, ['early', 'late']],
    ])
  })
})

describe('stepping', () => {
  it('wraps the year and stops at 29 February', () => {
    expect(stepDay(NEW_YEARS_EVE, 1)).toEqual({ month: 0, day: 1 })
    expect(stepDay({ month: 1, day: 28 }, 1)).toEqual({ month: 1, day: 29 })
  })

  it('finds the next day with something on it, across the year end', () => {
    expect(nearestDay([at('a', 2020, 2, 5)], NEW_YEARS_EVE, 1)).toEqual({ month: 2, day: 5 })
    expect(nearestDay([], NEW_YEARS_EVE, 1)).toBeNull()
  })
})

describe('parseDay', () => {
  it('round-trips a real day and refuses the rest', () => {
    expect(dayKey(parseDay('02-29')!)).toBe('02-29')
    for (const bad of ['', '02-30', '13-01', '00-10', '2-3', 'today']) expect(parseDay(bad)).toBeNull()
  })
})
