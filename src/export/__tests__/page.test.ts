/** The exported page is opened outside the app, so it has to be safe alone. */

import { describe, it, expect } from 'vitest'
import { renderPage } from '../page.ts'
import type { Tweet, Entity, MediaItem } from '../../archive/types.ts'

const tweet = (over: Partial<Tweet>) => ({
  id: '1', at: Date.UTC(2023, 0, 1), text: '', kind: 'post', likes: 0, retweets: 0,
  entities: [], media: [], replyTo: null, ...over,
}) as unknown as Tweet

const page = (t: Tweet, photos = new Map<string, string>()) => renderPage([t], { title: 'T', handle: 'me', photos })
const url = (target: string, start: number, end: number): Entity => ({ kind: 'url', text: 'shown', target, start, end })
const photo = (file: string): MediaItem => ({ id: file, kind: 'photo', file, width: 1, height: 1, present: true })

describe('renderPage', () => {
  it('escapes tweet text and the title', () => {
    const html = renderPage([tweet({ text: '<img src=x onerror=alert(1)>' })], { title: '</title><script>', handle: 'me', photos: new Map() })
    expect(html).not.toContain('<img')
    expect(html).not.toContain('<script')
  })

  it('links http URLs by their display text, and never a javascript: one', () => {
    const good = page(tweet({ text: 'see t.co/a', entities: [url('https://example.com/?a=1&b=2', 4, 10)] }))
    expect(good).toContain('<a href="https://example.com/?a=1&amp;b=2" rel="noreferrer noopener">shown</a>')
    const bad = page(tweet({ text: 'see t.co/a', entities: [url('javascript:alert(1)', 4, 10)] }))
    expect(bad).not.toContain('javascript:')
    expect(bad).toContain('see shown')
  })

  it('allows itself no network access', () => {
    expect(page(tweet({}))).toContain("default-src 'none'; img-src data:")
  })

  it('embeds the photos it was given and counts the ones it was not', () => {
    const html = page(tweet({ media: [photo('a.jpg'), photo('b.jpg')] }), new Map([['a.jpg', 'data:image/jpeg;base64,AA']]))
    expect(html).toContain('<img src="data:image/jpeg;base64,AA"')
    expect(html).toContain('1 photo or video not included')
  })
})
