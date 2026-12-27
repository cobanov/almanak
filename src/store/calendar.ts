/**
 * Calendar arithmetic, in the reader's own timezone.
 *
 * The archive stores UTC and every tweet is shown with its local time, so
 * days, months and years have to be local too. Filed by UTC, nine per cent of
 * the reference archive sat under a day other than the one printed beside it:
 * everything posted between midnight and three in Istanbul.
 *
 * Buckets are stepped with the Date constructor rather than by adding
 * milliseconds, because a day is 23 or 25 hours long twice a year.
 */

import type { Granularity } from './TweetStore.ts'

/** The start of the bucket `steps` away from the one containing `ms`. */
export function stepBucket(ms: number, g: Granularity, steps: number): number {
  const d = new Date(ms)
  const y = d.getFullYear(), m = d.getMonth(), day = d.getDate()
  switch (g) {
    case 'year': return +new Date(y + steps, 0, 1)
    case 'month': return +new Date(y, m + steps, 1)
    case 'week': return +new Date(y, m, day - ((d.getDay() + 6) % 7) + steps * 7) // Monday first
    case 'day': return +new Date(y, m, day + steps)
  }
}

export const bucketStart = (ms: number, g: Granularity) => stepBucket(ms, g, 0)
/** Exclusive: the first moment of the next bucket. */
export const bucketEnd = (ms: number, g: Granularity) => stepBucket(ms, g, 1)

export const yearOf = (ms: number) => new Date(ms).getFullYear()

/** A count of calendar days, for telling whether two dates are neighbours. */
export function dayNumber(ms: number): number {
  const d = new Date(ms)
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000
}

/** `2023-05-17`, the form dates take in links and files. */
export function isoDay(ms: number): string {
  const d = new Date(ms)
  const pad = (n: number, width: number) => String(n).padStart(width, '0')
  return `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`
}

/** First millisecond of an `isoDay`, `after` days later. NaN when it is not a date. */
export function parseIsoDay(value: string, after = 0, utc = false): number {
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return Number.NaN
  const parts = [Number(m[1]), Number(m[2]) - 1, Number(m[3]) + after] as const
  return utc ? Date.UTC(...parts) : +new Date(...parts)
}

/*
  Month names are English because the interface is; the 12 or 24 hour clock is
  the reader's own, which is a habit rather than a language.
*/
const { hourCycle } = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions()
const day = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' })
const time = new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit', hourCycle })

export const formatDay = (ms: number) => day.format(ms)
export const formatTime = (ms: number) => time.format(ms)
