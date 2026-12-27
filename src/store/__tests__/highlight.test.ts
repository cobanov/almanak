/** Whatever search finds, the highlight has to be able to show. */

import { describe, it, expect } from 'vitest'
import { matchRanges } from '../highlight.ts'

const hits = (text: string, query: string) => matchRanges(text, query).map(([a, b]) => text.slice(a, b))

describe('matchRanges', () => {
  it('marks across the dotted and dotless i', () => {
    expect(hits('dün IŞIK vardı', 'isik')).toEqual(['IŞIK'])
  })

  it('marks an inflected form from its stem', () => {
    expect(hits('yeni modelleri denedim', 'model')).toEqual(['modelleri'])
  })

  it('marks every occurrence, not every other one', () => {
    expect(hits('test test test', 'test')).toHaveLength(3)
  })

  it('marks a quoted phrase, after an emoji too', () => {
    expect(hits('🎉🎉 Çok Güzel bir gün', '"cok guzel"')).toEqual(['Çok Güzel'])
  })

  it('does not mark excluded words or operators', () => {
    expect(hits('media from the 2023 trip', '-trip from:2023 has:media')).toEqual([])
  })

  it('merges a word that sits inside a matched phrase', () => {
    expect(hits('one two', '"one two" two')).toEqual(['one two'])
  })
})
