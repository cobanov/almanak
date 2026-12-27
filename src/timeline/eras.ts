/**
 * Era detection: find where posting volume changed, then name each stretch by
 * the terms that were distinctively its own.
 *
 * The changepoint method is deliberately simple — a sliding comparison of mean
 * volume before and after each candidate boundary, keeping the strongest peaks
 * with a minimum separation. Anything more sophisticated would still be a
 * guess, and the labels are shown as inferred either way.
 */

import type { Bucket } from '../store/TweetStore.ts'
import type { Tweet } from '../archive/types.ts'
import { TermIndex } from '../analytics/terms.ts'
import { bucketEnd } from '../store/calendar.ts'

export interface Era {
  from: number
  /** Exclusive: the end of the era's last month. */
  to: number
  label: string
  tweets: number
  /** True when volume was far below the archive's median — a quiet stretch. */
  quiet: boolean
  /** True once a reader has renamed it: no longer inferred, so not styled as such. */
  edited?: boolean
}

/** Strength of a volume change at each boundary between buckets. */
function changeScores(buckets: Bucket[], window: number): number[] {
  return buckets.map((_, i) => {
    if (i < window || i > buckets.length - window) return 0
    let before = 0, after = 0
    for (let k = i - window; k < i; k++) before += buckets[k].total
    for (let k = i; k < i + window; k++) after += buckets[k].total
    before /= window; after /= window
    // Relative change, so a jump from 5 to 20 counts as much as 100 to 400.
    return Math.abs(after - before) / Math.max(1, (after + before) / 2)
  })
}

export function detectEras(buckets: Bucket[], tweets: Tweet[], maxEras = 6): Era[] {
  if (buckets.length < 6) return []

  const window = Math.max(2, Math.floor(buckets.length / 12))
  const scores = changeScores(buckets, window)
  const minGap = Math.max(3, Math.floor(buckets.length / (maxEras + 1)))

  const cuts: number[] = []
  const ranked = scores
    .map((score, i) => ({ score, i }))
    .sort((a, b) => b.score - a.score)

  for (const { score, i } of ranked) {
    if (cuts.length >= maxEras - 1) break
    if (score < 0.35) break
    if (cuts.every((c) => Math.abs(c - i) >= minGap)) cuts.push(i)
  }
  cuts.sort((a, b) => a - b)

  const bounds = [0, ...cuts, buckets.length]
  const medianVolume = [...buckets].map((b) => b.total).sort((a, b) => a - b)[buckets.length >> 1]

  const index = new TermIndex(tweets)

  const eras: Era[] = []
  for (let s = 0; s < bounds.length - 1; s++) {
    const slice = buckets.slice(bounds[s], bounds[s + 1])
    if (slice.length === 0) continue
    const from = slice[0].at
    const to = bucketEnd(slice[slice.length - 1].at, 'month')
    const count = slice.reduce((sum, b) => sum + b.total, 0)
    const meanVolume = count / slice.length
    const quiet = meanVolume < medianVolume * 0.45

    const { terms, total } = index.distinctive((t) => t.at >= from && t.at < to, 2)
    let label = total > 20 ? terms.map((t) => t.term).join(' · ') : ''
    if (quiet) label = 'quiet'

    eras.push({ from, to, label: label || '—', tweets: count, quiet })
  }
  return eras
}
