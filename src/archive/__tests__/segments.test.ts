/** What a reader sees of a tweet, against what X stores. */

import { describe, it, expect } from 'vitest'
import { bodyRange, linkSpans, plainText, repliedTo } from '../segments.ts'
import type { Entity, Tweet } from '../types.ts'

const photo = { id: 'm', kind: 'photo' as const, file: 'f.jpg', width: 1, height: 1, present: true }

const tweet = (over: Partial<Tweet>) =>
  ({ text: '', kind: 'post', entities: [], media: [], replyTo: null, ...over }) as Tweet

/** A URL entity over the first place `url` appears. */
const link = (text: string, url: string, label: string): Entity => ({
  kind: 'url', text: label, target: `https://${label}`,
  start: text.indexOf(url), end: text.indexOf(url) + url.length,
})

const body = (t: Tweet) => t.text.slice(...bodyRange(t))

describe('body', () => {
  it('drops the link that stands in for attached media', () => {
    expect(body(tweet({ text: 'look https://t.co/abc', media: [photo] }))).toBe('look')
    expect(body(tweet({ text: 'https://t.co/abc', media: [photo] }))).toBe('')
  })

  it('keeps a last link that goes somewhere else', () => {
    const text = 'read https://t.co/abc'
    const t = tweet({ text, media: [photo], entities: [link(text, 'https://t.co/abc', 'example.com')] })
    expect(body(t)).toBe(text)
    expect(body(tweet({ text }))).toBe(text)
  })

  it('moves the handles a reply is addressed to out of its text', () => {
    const t = tweet({ kind: 'reply', text: '@b @a yes, @c too', replyTo: 'a' })
    expect(body(t)).toBe('yes, @c too')
    expect(repliedTo(t)).toEqual(['a', 'b'])
    // Not a reply: the handle opens a sentence.
    expect(body(tweet({ text: '@a is right' }))).toBe('@a is right')
  })

  it('leaves nothing of a reply that is only a picture', () => {
    const t = tweet({ kind: 'reply', text: '@a https://t.co/abc', replyTo: 'a', media: [photo] })
    expect(body(t)).toBe('')
    expect(linkSpans(t)).toEqual([])
  })
})

describe('links', () => {
  it('include a t.co address X left out of the entities', () => {
    const [span] = linkSpans(tweet({ text: 'see https://t.co/abc' }))
    expect(span.href).toBe('https://t.co/abc')
    expect(linkSpans(tweet({ text: 'RT @a: see https://t.co/ab…' }))).toEqual([])
  })

  it('are written out in plain text', () => {
    const text = 'read https://t.co/abc now'
    const t = tweet({ text, entities: [link(text, 'https://t.co/abc', 'example.com')] })
    expect(plainText(t)).toBe('read example.com now')
    expect(plainText(t, 'href')).toBe('read https://example.com/ now')
  })
})
