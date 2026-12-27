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

/** Mentions, hashtags and URLs in reading order, with overlaps dropped. */
export function linkSpans(tweet: Tweet): LinkSpan[] {
  const out: LinkSpan[] = []
  let cursor = 0
  const entities = tweet.entities
    .filter((e) => e.start !== null && e.end !== null && e.kind !== 'media')
    .sort((a, b) => a.start! - b.start!)

  for (const e of entities) {
    if (e.start! < cursor) continue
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
