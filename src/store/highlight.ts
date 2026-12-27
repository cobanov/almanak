/**
 * Where a search query matched inside a tweet's text.
 *
 * This has to agree with MemoryStore's matching, not approximate it: "isik"
 * finds "IŞIK" and "model" finds "modelleri", so both must light up. Words are
 * compared by stem and phrases by folded text, exactly as the store does.
 */

import { fold, stem } from '../archive/turkish.ts'
import { parseQuery } from './MemoryStore.ts'

/** Half-open UTF-16 range into the text. */
export type Range = [start: number, end: number]

/** Folded text, and the original offset each folded character came from. */
function foldWithOffsets(text: string): { folded: string; offsets: number[] } {
  let folded = ''
  const offsets: number[] = []
  let at = 0
  for (const ch of text) {
    const f = fold(ch)
    for (let i = 0; i < f.length; i++) offsets.push(at)
    folded += f
    at += ch.length
  }
  offsets.push(at)
  return { folded, offsets }
}

export function matchRanges(text: string, query: string): Range[] {
  const { terms, phrases } = parseQuery(query)
  const found: Range[] = []

  if (terms.length) {
    for (const m of text.matchAll(/[\p{L}\p{N}_]+/gu)) {
      const s = stem(m[0])
      if (terms.some((term) => s.startsWith(term))) found.push([m.index, m.index + m[0].length])
    }
  }

  if (phrases.length) {
    const { folded, offsets } = foldWithOffsets(text)
    for (const phrase of phrases) {
      if (!phrase) continue
      for (let i = folded.indexOf(phrase); i >= 0; i = folded.indexOf(phrase, i + phrase.length)) {
        found.push([offsets[i], offsets[i + phrase.length]])
      }
    }
  }

  // Merge overlaps, so a word inside a matched phrase is not marked twice.
  found.sort((a, b) => a[0] - b[0])
  const out: Range[] = []
  for (const [start, end] of found) {
    const last = out[out.length - 1]
    if (last && start <= last[1]) last[1] = Math.max(last[1], end)
    else out.push([start, end])
  }
  return out
}
