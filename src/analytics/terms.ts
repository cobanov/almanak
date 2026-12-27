/**
 * Which words belonged to one stretch of an archive more than to the rest.
 *
 * Plain TF-IDF was not enough. Its idf only fades words found in most tweets,
 * and no word is in most tweets, so "iyi", "guzel" and "haha" led every year
 * by being common in all of them. Comparing the stretch with everything
 * outside it drops those without a list of them.
 */

import type { Tweet } from '../archive/types.ts'
import { tokenizeWithSurface, STOPWORDS } from '../archive/turkish.ts'

export interface Term { term: string; count: number }

/** The author's own words: no links, and no handles, which are people. */
const words = (text: string) => text.replace(/https?:\/\/\S+|@\w+/g, ' ')

export class TermIndex {
  /** Stems per tweet, null where the words are someone else's. */
  #stems: (Set<string> | null)[]
  #docFreq = new Map<string, number>()
  /** Stems are for matching; readers get the word people actually wrote. */
  #surfaces = new Map<string, Map<string, number>>()
  #total = 0
  #tweets: Tweet[]

  constructor(tweets: Tweet[]) {
    this.#tweets = tweets
    this.#stems = tweets.map((t) => {
      if (t.kind === 'retweet') return null
      this.#total++
      const seen = new Set<string>()
      for (const { stem, surface } of tokenizeWithSurface(words(t.text))) {
        if (stem.length <= 2 || STOPWORDS.has(stem) || /^\d+$/.test(stem)) continue
        let forms = this.#surfaces.get(stem)
        if (!forms) this.#surfaces.set(stem, (forms = new Map()))
        forms.set(surface, (forms.get(surface) ?? 0) + 1)
        seen.add(stem)
      }
      for (const stem of seen) this.#docFreq.set(stem, (this.#docFreq.get(stem) ?? 0) + 1)
      return seen
    })
  }

  /** The commonest spelling of a stem, for display. */
  #display(stem: string): string {
    let best = stem, most = 0
    for (const [form, n] of this.#surfaces.get(stem) ?? []) if (n > most) { best = form; most = n }
    return best
  }

  /** The most distinctive terms among the tweets `inside` accepts, and how many it accepted. */
  distinctive(inside: (t: Tweet) => boolean, top: number): { terms: Term[]; total: number } {
    const local = new Map<string, number>()
    let total = 0
    this.#stems.forEach((stems, i) => {
      if (!stems || !inside(this.#tweets[i])) return
      total++
      for (const stem of stems) local.set(stem, (local.get(stem) ?? 0) + 1)
    })

    const outside = this.#total - total
    const terms = [...local]
      .filter(([, n]) => n >= Math.max(3, total * 0.004))
      .map(([stem, count]) => {
        const here = count / total
        // One imagined use outside, so a word never seen there is not infinite.
        const there = (this.#docFreq.get(stem)! - count + 1) / (outside + 1)
        return { stem, count, score: here * Math.log(here / there) }
      })
      // With nothing outside to compare against, the commonest words stand.
      .filter((t) => outside === 0 || t.score > 0)
      .sort((a, b) => (outside === 0 ? b.count - a.count : b.score - a.score))
      .slice(0, top)
      .map(({ stem, count }) => ({ term: this.#display(stem), count }))
    return { terms, total }
  }
}
