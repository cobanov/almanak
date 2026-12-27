import { describe, it, expect } from 'vitest'
import { clientsOverTime, firstUse, gaps, orbit, vocabularyDrift } from '../panels.ts'
import { normalizeForSearch } from '../../archive/turkish.ts'
import type { Tweet } from '../../archive/types.ts'

const tweet = (at: number, text = '', over: Partial<Tweet> = {}) => ({
  id: `${at}`, at, text, normalized: normalizeForSearch(text), kind: 'post',
  client: 'web', entities: [], media: [], ...over,
}) as unknown as Tweet

const on = (year: number, month: number, day: number, hour = 12) => +new Date(year, month - 1, day, hour)

describe('vocabulary drift', () => {
  it('names what a year said more than the others, not what every year says', () => {
    const tweets = [2022, 2023].flatMap((year) =>
      Array.from({ length: 20 }, (_, i) =>
        tweet(on(year, 1, i + 1), `guzel ${year === 2022 ? 'pytorch' : 'diffusion'} @someone https://t.co/x`)))
    expect(vocabularyDrift(tweets).map((y) => y.terms.map((t) => t.term)))
      .toEqual([['pytorch'], ['diffusion']])
  })

  it('still answers for an archive of one year', () => {
    const tweets = Array.from({ length: 5 }, (_, i) => tweet(on(2023, 1, i + 1), 'pytorch'))
    expect(vocabularyDrift(tweets)[0].terms).toEqual([{ term: 'pytorch', count: 5 }])
  })
})

describe('streaks', () => {
  it('count local days, late nights included', () => {
    const { streaks } = gaps([
      tweet(on(2023, 3, 1, 0)), tweet(on(2023, 3, 1, 23)), tweet(on(2023, 3, 2, 1)), tweet(on(2023, 3, 3, 23)),
      tweet(on(2023, 3, 9)),
    ])
    expect(streaks.map((s) => s.days)).toEqual([3, 1])
  })
})

describe('first use', () => {
  const tweets = [tweet(1, 'mail geldi'), tweet(2, 'yapay zeka'), tweet(3, 'ai')]
  it('looks for the word, not the letters', () => {
    expect(firstUse(tweets, 'ai')?.at).toBe(3)
  })
  it('takes every word typed', () => {
    expect(firstUse(tweets, 'yapay zeka')?.at).toBe(2)
    expect(firstUse(tweets, 'yapay mail')).toBeNull()
  })
})

describe('orbit', () => {
  it('leaves the author out', () => {
    const mention = (target: string) => ({ kind: 'mention', target }) as Tweet['entities'][number]
    const { entries } = orbit([tweet(1, '', { entities: [mention('Me'), mention('you')] })], 'me')
    expect(entries.map((e) => e.handle)).toEqual(['you'])
  })
})

describe('clients', () => {
  it('fold into "other" when no year shows them', () => {
    const tweets = Array.from({ length: 200 }, (_, i) => tweet(on(2023, 1, 1) + i, '', { client: i ? 'web' : 'rare' }))
    expect(clientsOverTime(tweets).clients).toEqual(['web', 'other'])
  })
})
