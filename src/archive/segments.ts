/**
 * A tweet's links, as spans over its text.
 *
 * The app and the exported page both draw these, and they must agree on which
 * URLs are safe to make clickable. So that decision is made here, once.
 */

import type { Tweet } from './types.ts'

export interface LinkSpan {
  /** UTF-16 offsets into the tweet's text. */
  start: number
  end: number
  /** Null for a scheme that is never linked. Its text still shows. */
  href: string | null
  /** Display text where it differs from the text itself, as a t.co URL's does. */
  label: string | null
}

/**
 * Only these schemes are ever put in an href.
 *
 * X emits http(s) expanded_urls, so this is not a live vector — but the input
 * is a file the user supplies, and a malformed or hand-edited archive should
 * not be able to talk the renderer into a javascript: link.
 */
export function safeHref(url: string): string | null {
  try {
    const parsed = new URL(url, 'https://x.com')
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null
  } catch {
    return null
  }
}

export function statusUrl(handle: string, id: string) {
  return `https://x.com/${handle}/status/${id}`
}

type Texted = Pick<Tweet, 'text' | 'kind' | 'entities' | 'media'>

/** Not one a retweet was cut off inside: "t.co/Uhh…" leads nowhere. */
const T_CO = /https?:\/\/t\.co\/\w+(?![\w…])/g

/**
 * The part of the text a reader wrote, as UTF-16 offsets.
 *
 * X stores two things around it that its own site never shows: the handles a
 * reply is addressed to, and a t.co link standing in for the attached media.
 * The first belongs in "replying to", the second is the picture underneath.
 */
export function bodyRange(tweet: Texted): [start: number, end: number] {
  const { text } = tweet
  const start = tweet.kind === 'reply' ? text.match(/^(?:@\w+\s+)*(?:@\w+$)?/)![0].length : 0
  let end = text.trimEnd().length
  if (tweet.media.length > 0) {
    const link = text.slice(0, end).match(/\s*https?:\/\/t\.co\/\w+$/)
    const isMedia = link && !tweet.entities.some((e) => e.kind === 'url' && e.end === end)
    if (isMedia) end = link.index!
  }
  return [start, Math.max(start, end)]
}

/** Everyone a reply is addressed to, the author of its parent first. */
export function repliedTo(tweet: Tweet): string[] {
  const handles = tweet.text.slice(0, bodyRange(tweet)[0]).match(/\w+/g) ?? []
  const all = tweet.replyTo ? [tweet.replyTo, ...handles] : [...handles]
  const seen = new Set<string>()
  return all.filter((h) => !seen.has(h.toLowerCase()) && seen.add(h.toLowerCase()))
}

/** Mentions, hashtags and URLs in reading order, with overlaps dropped. */
export function linkSpans(tweet: Texted): LinkSpan[] {
  const out: LinkSpan[] = []
  const [bodyStart, bodyEnd] = bodyRange(tweet)
  let cursor = bodyStart
  const known = tweet.entities.filter((e) => e.start !== null && e.end !== null && e.kind !== 'media')
  // X leaves some t.co links out of the entities. They still go somewhere.
  const loose = [...tweet.text.matchAll(T_CO)]
    .filter((m) => !known.some((e) => e.start! < m.index + m[0].length && e.end! > m.index))
    .map((m) => ({ kind: 'url' as const, text: m[0], target: m[0], start: m.index, end: m.index + m[0].length }))
  const entities = [...known, ...loose].sort((a, b) => a.start! - b.start!)

  for (const e of entities) {
    if (e.start! < cursor || e.end! > bodyEnd) continue
    const target =
      e.kind === 'mention' ? `https://x.com/${encodeURIComponent(e.target)}`
      : e.kind === 'hashtag' ? `https://x.com/hashtag/${encodeURIComponent(e.target)}`
      : e.target
    out.push({
      start: e.start!, end: e.end!,
      href: safeHref(target),
      label: e.kind === 'url' ? e.text : null,
    })
    cursor = e.end!
  }
  return out
}

/**
 * The body with each link written out, for previews and anything copied.
 * `links` picks the short form a reader sees or the address it leads to.
 */
export function plainText(tweet: Texted, links: 'label' | 'href' = 'label'): string {
  const [start, end] = bodyRange(tweet)
  let out = '', cursor = start
  for (const span of linkSpans(tweet)) {
    if (span.label === null) continue
    out += tweet.text.slice(cursor, span.start) + ((links === 'href' && span.href) || span.label)
    cursor = span.end
  }
  return out + tweet.text.slice(cursor, end)
}
