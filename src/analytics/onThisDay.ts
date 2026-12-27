/**
 * One calendar day across every year of the archive.
 *
 * Days are local, like the times shown beside each tweet. In UTC, a tweet
 * posted at one in the morning in Istanbul would be filed under the day before.
 */

import type { Tweet } from '../archive/types.ts'

/** 0-based month, as Date has it. */
export interface CalendarDay { month: number; day: number }

export interface YearOfDay { year: number; tweets: Tweet[] }

/** A leap year, so 29 February can be reached. */
const LEAP_YEAR = 2024

export function dayOf(ms: number): CalendarDay {
  const d = new Date(ms)
  return { month: d.getMonth(), day: d.getDate() }
}

export function stepDay({ month, day }: CalendarDay, step: number): CalendarDay {
  const d = new Date(LEAP_YEAR, month, day + step)
  return { month: d.getMonth(), day: d.getDate() }
}

/** "12-27", for the URL. */
export function dayKey({ month, day }: CalendarDay): string {
  return `${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** Null for anything that is not a real calendar day. */
export function parseDay(key: string): CalendarDay | null {
  const m = key.match(/^(\d{2})-(\d{2})$/)
  if (!m) return null
  const day = { month: Number(m[1]) - 1, day: Number(m[2]) }
  return dayKey(stepDay(day, 0)) === key ? day : null
}

/** Newest year first, and oldest tweet first within a year, as the day went. */
export function onThisDay(tweets: Tweet[], { month, day }: CalendarDay): YearOfDay[] {
  const years = new Map<number, Tweet[]>()
  for (const t of tweets) {
    const d = new Date(t.at)
    if (d.getMonth() !== month || d.getDate() !== day) continue
    const list = years.get(d.getFullYear())
    if (list) list.push(t)
    else years.set(d.getFullYear(), [t])
  }
  return [...years.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, list]) => ({ year, tweets: list.sort((a, b) => a.at - b.at) }))
}

/** The next calendar day in `direction` with anything on it, or null. */
export function nearestDay(tweets: Tweet[], from: CalendarDay, direction: -1 | 1): CalendarDay | null {
  const present = new Set(tweets.map((t) => dayKey(dayOf(t.at))))
  let at = from
  for (let i = 0; i < 366; i++) {
    at = stepDay(at, direction)
    if (present.has(dayKey(at))) return at
  }
  return null
}
