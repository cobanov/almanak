/**
 * Tweets as one HTML file that works on its own: no scripts, no requests, and
 * photos carried inside it. Its CSP refuses anything else, so the promise the
 * app makes about the network holds for what it hands out too.
 *
 * Pure string building. exporters.ts reads the photos and saves the result.
 */

import type { Tweet } from '../archive/types.ts'
import { bodyRange, linkSpans, repliedTo, statusUrl } from '../archive/segments.ts'
import { formatDay } from '../store/calendar.ts'

export interface PageOptions {
  title: string
  handle: string
  /** Data URIs by media filename. A photo that is not here is counted, not drawn. */
  photos: Map<string, string>
}

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ENTITIES[c])

const STYLE = `
:root{color-scheme:light dark;--bg:#fff;--text:#0f1419;--dim:#536471;--accent:#1a8cd8;--edge:#eff3f4}
@media(prefers-color-scheme:dark){:root{--bg:#000;--text:#e7e9ea;--dim:#71767b;--accent:#1d9bf0;--edge:#2f3336}}
body{margin:0 auto;padding:32px 16px;max-width:640px;background:var(--bg);color:var(--text);font:16px/1.6 system-ui,sans-serif}
h1{font-size:24px;line-height:1.3;margin:0 0 4px}
a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}
article{padding:20px 0;border-bottom:1px solid var(--edge)}
article p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}
img{display:block;max-width:100%;height:auto;margin-top:12px;border-radius:4px}
.meta{color:var(--dim);font-size:13px;margin-top:8px}.meta a{color:inherit}
`.trim()

function textHtml(tweet: Tweet): string {
  const [start, end] = bodyRange(tweet)
  let out = ''
  let cursor = start
  for (const span of linkSpans(tweet)) {
    out += escapeHtml(tweet.text.slice(cursor, span.start))
    const label = escapeHtml(span.label ?? tweet.text.slice(span.start, span.end))
    out += span.href ? `<a href="${escapeHtml(span.href)}" rel="noreferrer noopener">${label}</a>` : label
    cursor = span.end
  }
  return out + escapeHtml(tweet.text.slice(cursor, end))
}

const count = (n: number, one: string) => `${n.toLocaleString('en')} ${one}${n === 1 ? '' : 's'}`

function tweetHtml(tweet: Tweet, { handle, photos }: PageOptions): string {
  const images = tweet.media
    .map((m) => photos.get(m.file))
    .filter((uri) => uri !== undefined)
    .map((uri) => `<img src="${uri}" alt="Photo from this tweet">`)
  const absent = tweet.media.length - images.length

  const meta = [
    `<a href="${escapeHtml(statusUrl(handle, tweet.id))}" rel="noreferrer noopener"><time datetime="${
      new Date(tweet.at).toISOString()}">${formatDay(tweet.at)}</time></a>`,
    tweet.kind === 'reply' ? `replying to ${repliedTo(tweet).map((h) => `@${escapeHtml(h)}`).join(' ')}` : '',
    tweet.likes > 0 ? `♥ ${tweet.likes.toLocaleString('en')}` : '',
    tweet.retweets > 0 ? `↻ ${tweet.retweets.toLocaleString('en')}` : '',
    absent > 0 ? `${absent} ${absent === 1 ? 'photo or video' : 'photos or videos'} not included` : '',
  ].filter(Boolean)

  return `<article><p>${textHtml(tweet)}</p>${images.join('')}<div class="meta">${meta.join(' · ')}</div></article>`
}

export function renderPage(tweets: Tweet[], options: PageOptions): string {
  const title = escapeHtml(options.title)
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<title>${title}</title>
<style>${STYLE}</style>
</head>
<body>
<h1>${title}</h1>
<div class="meta">@${escapeHtml(options.handle)} · ${count(tweets.length, 'tweet')} · counts are as of the export</div>
${tweets.map((t) => tweetHtml(t, options)).join('\n')}
</body>
</html>
`
}
