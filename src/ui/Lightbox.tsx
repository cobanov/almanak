/**
 * One picture or video at full size, over whatever view it was opened from.
 *
 * Black in both themes, so everything on it is set in white rather than in
 * the theme's text colour, which is near black in light mode.
 */

import { useEffect, useRef, useState } from 'react'
import type { MediaItem, Tweet } from '../archive/types.ts'
import { plainText, statusUrl } from '../archive/segments.ts'
import { formatDay } from '../store/calendar.ts'
import { useMedia, useStore } from '../app/state.tsx'
import { useEscape, useParam } from '../app/router.ts'

export interface LightboxItem { tweet: Tweet; media: MediaItem; index: number }

export function Lightbox({ entries, at, onClose, onMove, handle }: {
  entries: LightboxItem[]; at: number; onClose(): void; onMove(next: number): void; handle: string
}) {
  const loader = useMedia()
  const [url, setUrl] = useState<string | null>(null)
  const entry = entries[at]
  const touchX = useRef<number | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  // Keyboard and screen readers follow the viewer in, and back out again.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    return () => before?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    let live = true
    setUrl(null)
    if (entry) void loader.get(entry.media.file).then((u) => { if (live) setUrl(u) })
    return () => { live = false }
  }, [entry, loader])

  useEscape(onClose)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') onMove(Math.max(0, at - 1))
      if (e.key === 'ArrowRight') onMove(Math.min(entries.length - 1, at + 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [at, entries.length, onMove])

  if (!entry) return null
  const isVideo = entry.media.file.toLowerCase().endsWith('.mp4')

  return (
    <div
      className="fixed inset-0 z-50 bg-black flex flex-col"
      role="dialog" aria-modal="true" aria-label="Media viewer"
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX }}
      onTouchEnd={(e) => {
        if (touchX.current === null) return
        const dx = e.changedTouches[0].clientX - touchX.current
        if (Math.abs(dx) > 60) onMove(Math.min(entries.length - 1, Math.max(0, at + (dx < 0 ? 1 : -1))))
        touchX.current = null
      }}
    >
      <div className="flex items-center gap-3 px-4 py-2 text-xs text-white/60">
        {entries.length > 1 && <span className="tnum">{at + 1} / {entries.length}</span>}
        {url && (
          <a href={url} download={entry.media.file} className="hover:text-[var(--accent)]">
            download original
          </a>
        )}
        <button ref={closeRef} onClick={onClose} className="ml-auto hover:text-white">close (esc)</button>
      </div>

      <div className="flex-1 min-h-0 flex items-center justify-center px-4 relative" onClick={onClose}>
        {/* On-screen arrows: a phone has no arrow keys. */}
        {entries.length > 1 && <><button
          onClick={(e) => { e.stopPropagation(); onMove(Math.max(0, at - 1)) }}
          disabled={at === 0}
          aria-label="Previous"
          className="absolute left-2 z-10 w-10 h-10 rounded-full bg-black/40 text-white/80
                     hover:bg-black/70 disabled:invisible"
        >‹</button>
        <button
          onClick={(e) => { e.stopPropagation(); onMove(Math.min(entries.length - 1, at + 1)) }}
          disabled={at === entries.length - 1}
          aria-label="Next"
          className="absolute right-2 z-10 w-10 h-10 rounded-full bg-black/40 text-white/80
                     hover:bg-black/70 disabled:invisible"
        >›</button></>}

        {url && (isVideo
          ? <video src={url} controls autoPlay className="max-h-full max-w-full"
                   onClick={(e) => e.stopPropagation()} />
          : <img src={url} className="max-h-full max-w-full object-contain"
                 alt={plainText(entry.tweet).slice(0, 200) || 'Media'}
                 onClick={(e) => e.stopPropagation()} />)}
      </div>

      <div className="px-4 py-3 max-w-2xl mx-auto w-full text-sm">
        <p className="whitespace-pre-wrap break-words text-white/90 leading-relaxed max-h-[20vh] overflow-auto">{plainText(entry.tweet)}</p>
        <div className="flex items-center gap-3 mt-2.5">
          <span data-numeric className="text-xs text-white/60">
            {formatDay(entry.tweet.at)} · ♥ {entry.tweet.likes.toLocaleString('en')}
          </span>
          <a
            href={statusUrl(handle, entry.tweet.id)}
            target="_blank" rel="noreferrer noopener"
            className="ml-auto px-2.5 py-1 text-xs rounded-sm border border-white/25
                       text-white/60 hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >open on x.com ↗</a>
        </div>
      </div>
    </div>
  )
}

/** The viewer for a tweet's own media, opened by `item` in any view's URL. */
export function TweetLightbox() {
  const store = useStore()
  const [item, setItem] = useParam('item')
  const [id, index] = item.split(':')
  const tweet = store.byId(id)
  const entries = (tweet?.media ?? [])
    .map((media, index) => ({ tweet: tweet!, media, index }))
    .filter((e) => e.media.present)
  const at = entries.findIndex((e) => e.index === Number(index))
  if (at < 0) return null
  return (
    <Lightbox
      entries={entries} at={at} handle={store.meta.handle}
      onClose={() => setItem(null)}
      onMove={(next) => setItem(`${id}:${entries[next].index}`)}
    />
  )
}
