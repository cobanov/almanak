/**
 * One tweet, rendered honestly.
 *
 * Two decisions here come straight from what the archive actually contains:
 *
 * - A reply's parent is not in the export. Rather than showing an orphaned
 *   fragment, the missing parent is drawn as a labelled void with a link out.
 *   Sixty per cent of a real archive is these.
 * - Retweets and long posts are stored cut off and cannot be recovered. They
 *   are labelled rather than presented as if they were complete.
 */

import { useState, useEffect, memo } from 'react'
import type { MediaItem, Tweet } from '../archive/types.ts'
import { bodyRange, linkSpans, plainText, repliedTo, statusUrl } from '../archive/segments.ts'
import { useMedia } from '../app/state.tsx'
import { useNavigate, useParam } from '../app/router.ts'
import { matchRanges, type Range } from '../store/highlight.ts'
import { formatDay, formatTime } from '../store/calendar.ts'
import { ratioOf } from '../media/justify.ts'
import { CopyButton } from './primitives.tsx'

/** `text.slice(from, to)` with the parts inside `ranges` wrapped in <mark>. */
function marked(text: string, from: number, to: number, ranges: Range[]): React.ReactNode[] {
  const out: React.ReactNode[] = []
  let cursor = from
  for (const [start, end] of ranges) {
    const a = Math.max(start, cursor), b = Math.min(end, to)
    if (a >= b) continue
    if (a > cursor) out.push(text.slice(cursor, a))
    out.push(
      <mark key={`m${a}`} className="bg-[var(--accent)]/25 text-inherit rounded-[2px]">{text.slice(a, b)}</mark>,
    )
    cursor = b
  }
  if (cursor < to) out.push(text.slice(cursor, to))
  return out
}

/**
 * Linkify mentions, hashtags and URLs using the converted entity offsets, and
 * mark search matches in the same pass so a result list keeps its links.
 */
function renderText(tweet: Tweet, query = '') {
  const ranges = query ? matchRanges(tweet.text, query) : []
  const out: React.ReactNode[] = []
  const [start, bodyEnd] = bodyRange(tweet)
  let cursor = start
  for (const { start, end, href, label } of linkSpans(tweet)) {
    if (start > cursor) out.push(...marked(tweet.text, cursor, start, ranges))
    // A URL shows its display form, which has offsets of its own.
    const text = label
      ? marked(label, 0, label.length, query ? matchRanges(label, query) : [])
      : marked(tweet.text, start, end, ranges)
    out.push(
      href
        ? <a key={`e${start}`} href={href} target="_blank" rel="noreferrer noopener"
             className="text-[var(--accent)] hover:underline break-words">{text}</a>
        // A scheme we will not link. Show the text; do not make it clickable.
        : <span key={`e${start}`} className="break-words">{text}</span>,
    )
    cursor = end
  }
  if (cursor < bodyEnd) out.push(...marked(tweet.text, cursor, bodyEnd, ranges))
  return out
}

/** A lone picture keeps its shape up to this height. */
const MAX_HEIGHT = 480

function MediaThumb({ item, alt, alone, onOpen }: {
  item: MediaItem; alt: string; alone: boolean; onOpen(): void
}) {
  const loader = useMedia()
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let live = true
    void loader.get(item.file).then((u) => { if (live) { setUrl(u); if (!u) setFailed(true) } })
    return () => { live = false }
  }, [item.file, loader])

  const isVideo = item.file.toLowerCase().endsWith('.mp4')

  if (failed) {
    return (
      <div className="aspect-square max-w-40 grid place-items-center bg-[var(--surface-lit)] border border-[var(--edge)] rounded-sm">
        <span className="text-[10px] text-[var(--text-dim)] px-2 text-center">file not in archive</span>
      </div>
    )
  }

  // Cropping a lone screenshot to a square cuts off what it says. The limits
  // only stop a very long or very wide one from becoming a sliver.
  const ratio = Math.min(3, Math.max(0.6, ratioOf(item.width, item.height)))
  return (
    <button
      onClick={onOpen}
      aria-label={isVideo ? `Play video from this tweet: ${alt}` : `Open image: ${alt}`}
      style={alone ? { aspectRatio: ratio, width: `min(100%, ${Math.round(MAX_HEIGHT * ratio)}px)` } : undefined}
      className={`block overflow-hidden rounded-sm bg-[var(--surface-lit)] relative ${
        alone ? '' : 'w-full aspect-square last:odd:col-span-2 last:odd:aspect-[2/1]'
      }`}
    >
      {url && (isVideo
        ? <video src={url} className="w-full h-full object-cover" muted playsInline preload="metadata" />
        : <img src={url} alt={alt} loading="lazy" className="w-full h-full object-cover" />)}
      {isVideo && <PlayMark />}
    </button>
  )
}

/** A video whose first frame is black is otherwise an empty rectangle. */
export function PlayMark() {
  return (
    <span aria-hidden className="absolute inset-0 grid place-items-center pointer-events-none">
      <span className="w-9 h-9 rounded-full bg-black/45 border border-white/25
                       grid place-items-center text-white/80 text-[11px] pl-0.5">▶</span>
    </span>
  )
}

export const TweetView = memo(function TweetView({ tweet, handle, highlight, inThread = false }: {
  tweet: Tweet
  handle: string
  highlight?: string
  /** Inside the thread reader, which already says where in the thread this is. */
  inThread?: boolean
}) {
  const navigate = useNavigate()
  const [, openItem] = useParam('item')
  const text = renderText(tweet, highlight)
  const url = statusUrl(handle, tweet.id)

  return (
    <article className="py-4 px-4 border-b border-[var(--edge)]">
      {/* The other half of the conversation, which X does not include. */}
      {tweet.kind === 'reply' && (
        <p className="mb-2 pl-3 border-l border-dashed border-[var(--edge)] text-xs text-[var(--text-dim)]">
          replying to{' '}
          {repliedTo(tweet).map((h) => (
            <a key={h} href={`https://x.com/${h}`} target="_blank" rel="noreferrer noopener"
               className="text-[var(--accent)] hover:underline mr-1.5">@{h}</a>
          ))}
          {tweet.replyTo && tweet.replyToId && (
            <a href={statusUrl(tweet.replyTo, tweet.replyToId)} target="_blank" rel="noreferrer noopener"
               title="Their message is not in this archive. This opens it on x.com."
               className="hover:text-[var(--accent)] whitespace-nowrap">their message ↗</a>
          )}
        </p>
      )}

      {tweet.threadId && tweet.threadIndex > 0 && !inThread && (
        <button
          onClick={() => navigate('threads', new URLSearchParams({ thread: tweet.threadId! }))}
          className="block text-xs text-[var(--text-dim)] hover:text-[var(--accent)] mb-2"
        >
          part <span data-numeric>{tweet.threadIndex}</span> of a thread ›
        </button>
      )}

      {text.length > 0 && <p className="whitespace-pre-wrap break-words leading-relaxed">{text}</p>}

      {tweet.truncated && (
        <p className="text-xs text-[var(--text-dim)] mt-2">
          Cut off in the export.{' '}
          <a href={url} target="_blank" rel="noreferrer noopener"
             className="text-[var(--accent)] hover:underline">Read the rest on x.com</a>
        </p>
      )}

      {tweet.media.length > 0 && (
        <div className={`mt-3 ${tweet.media.length === 1 ? '' : 'grid gap-1 grid-cols-2 max-w-md'}`}>
          {tweet.media.map((m, i) => (
            <MediaThumb
              key={m.id + i} item={m} alone={tweet.media.length === 1}
              alt={plainText(tweet).slice(0, 120) || 'Media from this tweet'}
              onOpen={() => openItem(`${tweet.id}:${i}`, true)}
            />
          ))}
        </div>
      )}

      <footer className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-3 text-xs text-[var(--text-dim)] [&>*]:whitespace-nowrap">
        <a href={url} target="_blank" rel="noreferrer noopener" className="hover:text-[var(--accent)] tnum">
          <time dateTime={new Date(tweet.at).toISOString()}>{formatDay(tweet.at)}</time>
          <span className="mx-1.5 opacity-50">·</span>
          {formatTime(tweet.at)}
        </a>
        <span className="hidden sm:inline">{tweet.client}</span>
        {tweet.likes > 0 && <span className="tnum">♥ {tweet.likes.toLocaleString('en')}</span>}
        {tweet.retweets > 0 && <span className="tnum">↻ {tweet.retweets.toLocaleString('en')}</span>}
        {tweet.deleted && <span className="text-[var(--danger)]">deleted</span>}
        {tweet.revisions > 1 && (
          <span title={`Stored as ${tweet.revisions} revisions; showing the last`}>
            edited ×{tweet.revisions - 1}
          </span>
        )}
        <CopyButton
          className="ml-auto" title="Copy as Markdown"
          text={() => `> ${plainText(tweet, 'href').replace(/\n/g, '\n> ')}\n\n— [@${handle}](${url}), ${formatDay(tweet.at)}`}
        />
      </footer>
    </article>
  )
})
