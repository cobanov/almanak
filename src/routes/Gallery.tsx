/**
 * Every image and video in the archive, laid out at its own proportions.
 *
 * V1 cropped everything to a square, which is tidy and throws away the shape
 * of the picture. This justifies rows using the dimensions X recorded, so a
 * panorama reads as a panorama. The layout is computed before any image loads,
 * so nothing reflows and virtualization needs no measurement pass.
 *
 * Media is still fetched only for visible rows, and the loader's LRU revokes
 * object URLs on eviction — without that, a long scroll keeps every image ever
 * shown resident.
 */

import { useMemo, useRef, useState, useEffect, useLayoutEffect, useCallback } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useStore, useMedia } from '../app/state.tsx'
import { useParam } from '../app/router.ts'
import { Button, Empty, Num } from '../ui/primitives.tsx'
import { plainText, statusUrl } from '../archive/segments.ts'
import { formatDay, yearOf } from '../store/calendar.ts'
import { Lightbox, type LightboxItem } from '../ui/Lightbox.tsx'
import { PlayMark } from '../ui/TweetView.tsx'
import { justify, ratioOf, type Row } from '../media/justify.ts'

interface Entry extends LightboxItem { ratio: number }

const GAP = 4

/**
 * The container's width, measured synchronously on mount and then observed.
 *
 * Waiting for the ResizeObserver's first callback is not enough: the layout
 * depends on this number, so a width of zero means zero rows, and if that
 * first callback does not arrive the gallery renders nothing at all. Read the
 * element directly before paint, then let the observer handle changes.
 */
function useContainerWidth(ref: React.RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(0)

  // oxlint flags the setState below as a cascading render. It is deliberate:
  // the layout depends on a measurement only the DOM can give, and taking it
  // before paint is what stops the gallery rendering zero rows on first frame.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setWidth(el.clientWidth)
    const ro = new ResizeObserver(([entry]) => {
      const next = entry.contentRect.width
      if (next > 0) setWidth(next)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])

  return width
}

function Tile({ entry, width, height, onOpen, handle }: {
  entry: Entry; width: number; height: number; onOpen(): void; handle: string
}) {
  const loader = useMedia()
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    void loader.get(entry.media.file).then((u) => { if (live) setUrl(u) })
    return () => { live = false }
  }, [entry.media.file, loader])

  const isVideo = entry.media.file.toLowerCase().endsWith('.mp4')
  const label = plainText(entry.tweet).slice(0, 120) || 'Media from this tweet'
  const date = new Date(entry.tweet.at)

  return (
    <div className="relative group shrink-0" style={{ width, height }}>
      <button
        onClick={onOpen}
        aria-label={`${isVideo ? 'Play video' : 'Open image'} from ${formatDay(entry.tweet.at)}: ${label}`}
        className="block w-full h-full overflow-hidden rounded-sm bg-[var(--surface)]
                   border border-transparent hover:border-[var(--accent)] transition-colors"
      >
        {url ? (
          isVideo
            ? <video src={url} className="w-full h-full object-cover" muted playsInline preload="metadata" />
            : <img src={url} loading="lazy" className="w-full h-full object-cover" alt={label} />
        ) : (
          <span className="block w-full h-full bg-[var(--surface-lit)]" />
        )}

        {isVideo && <PlayMark />}
      </button>

      {/* Provenance without opening the lightbox: what it is, when, and a way
          straight to the real tweet. */}
      <div className="absolute inset-x-0 bottom-0 p-1.5 flex items-end gap-1.5
                      bg-gradient-to-t from-black/70 to-transparent
                      opacity-0 group-hover:opacity-100 focus-within:opacity-100
                      transition-opacity pointer-events-none rounded-b-sm">
        <span data-numeric className="text-[10px] text-white/85 pointer-events-none">
          {date.toLocaleDateString('en', { month: 'short', year: 'numeric' })}
          {entry.tweet.likes > 0 && ` · ♥ ${entry.tweet.likes.toLocaleString('en')}`}
        </span>
        <a
          href={statusUrl(handle, entry.tweet.id)}
          target="_blank" rel="noreferrer noopener"
          onClick={(e) => e.stopPropagation()}
          aria-label={`Open this tweet on x.com, from ${formatDay(entry.tweet.at)}`}
          className="ml-auto pointer-events-auto text-[10px] text-white/85 hover:text-white
                     px-1 rounded-sm bg-black/40"
        >↗</a>
      </div>

      {isVideo && (
        <span className="absolute top-1 right-1 text-[10px] px-1 rounded-sm bg-black/60 text-white pointer-events-none">
          {entry.media.kind}
        </span>
      )}
    </div>
  )
}

export function Gallery() {
  const store = useStore()
  const scrollRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLDivElement>(null)
  const width = useContainerWidth(measureRef)
  const [item, setItem] = useParam('item')
  const [kind, setKind] = useParam('type')
  const [year, setYear] = useParam('year')
  const [shuffled, setShuffled] = useState<number[] | null>(null)

  const years = useMemo(() => {
    const set = new Set<number>()
    for (const t of store.tweets) if (t.media.length) set.add(yearOf(t.at))
    return [...set].sort((a, b) => b - a)
  }, [store])

  const all = useMemo<Entry[]>(() => {
    const out: Entry[] = []
    const wantYear = year ? Number(year) : null
    for (const tweet of store.tweets) {
      if (wantYear !== null && yearOf(tweet.at) !== wantYear) continue
      tweet.media.forEach((media, index) => {
        if (!media.present) return
        if (kind && media.kind !== kind) return
        out.push({ tweet, media, index, ratio: ratioOf(media.width, media.height) })
      })
    }
    return out.reverse() // newest first
  }, [store, kind, year])

  const entries = useMemo(() => {
    if (!shuffled) return all
    return shuffled.map((i) => all[i]).filter(Boolean)
  }, [all, shuffled])

  const targetHeight = width < 640 ? 150 : width < 1100 ? 200 : 240

  const { rows, totalHeight } = useMemo(
    () => justify(entries, { containerWidth: width, targetHeight, gap: GAP }),
    [entries, width, targetHeight],
  )

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    // Heights are exact because the layout was computed from stored dimensions.
    estimateSize: (i) => rows[i].height + GAP,
    overscan: 3,
  })

  useEffect(() => { virtualizer.measure() }, [rows, virtualizer])

  const shuffle = useCallback(() => {
    const order = all.map((_, i) => i)
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[order[i], order[j]] = [order[j], order[i]]
    }
    setShuffled(order)
    scrollRef.current?.scrollTo({ top: 0 })
  }, [all])

  const openIndex = useMemo(() => {
    if (!item) return -1
    const [id, i] = item.split(':')
    return entries.findIndex((e) => e.tweet.id === id && e.index === Number(i))
  }, [item, entries])

  // Which month is at the top of the viewport. Meaningless once shuffled.
  const stickyLabel = useMemo(() => {
    if (shuffled) return null
    const first = virtualizer.getVirtualItems()[0]
    const row = first && rows[first.index]
    const at = row?.items[0]?.item.tweet.at
    return at
      ? new Date(at).toLocaleDateString('en', { month: 'long', year: 'numeric' })
      : null
  }, [virtualizer, rows, shuffled])

  const chip = (active: boolean) =>
    `px-2 py-1 rounded-sm border transition-colors ${
      active ? 'border-[var(--accent)] text-[var(--accent)]'
             : 'border-[var(--edge)] text-[var(--text-dim)] hover:border-[var(--text-dim)]'
    }`

  return (
    <div className="h-full flex flex-col">
      <div className="border-b border-[var(--edge)] px-4 py-2 flex items-center gap-2 text-xs flex-wrap sm:flex-nowrap">
        {(['photo', 'video', 'gif'] as const).map((k) => (
          <button key={k} onClick={() => setKind(kind === k ? null : k)} className={chip(kind === k)}>
            {k}
          </button>
        ))}

        <span className="hidden sm:block w-px h-4 bg-[var(--edge)] mx-1" />

        <div className="order-last sm:order-none w-full sm:w-auto min-w-0 flex gap-1 overflow-x-auto">
          {years.map((y) => (
            <button
              key={y}
              onClick={() => setYear(year === String(y) ? null : String(y))}
              className={`${chip(year === String(y))} tnum shrink-0`}
            >{y}</button>
          ))}
        </div>

        <Button onClick={shuffled ? () => setShuffled(null) : shuffle} className="!py-1">
          {shuffled ? 'unshuffle' : 'shuffle'}
        </Button>
        <span className="ml-auto text-[var(--text-dim)]"><Num value={entries.length} /> items</span>
      </div>

      {/* The gutter is reserved whether or not a scrollbar is showing. Without
          it the container narrows the moment content appears, and every row is
          justified to a width that no longer exists. */}
      <div ref={scrollRef} className="flex-1 overflow-y-scroll overflow-x-hidden relative [scrollbar-gutter:stable]">
        {stickyLabel && entries.length > 0 && (
          <div className="sticky top-0 z-10 px-3 py-1 text-[10px] tracking-wider uppercase
                          text-[var(--text-dim)] bg-[var(--bg)]/85 backdrop-blur-sm w-fit rounded-br-sm">
            {stickyLabel}
          </div>
        )}
        <div ref={measureRef} className="px-1">
          {entries.length === 0 ? (
            <Empty
              title={year || kind ? 'No media matches these filters.' : 'No media in this archive.'}
              action={(year || kind)
                ? <button onClick={() => { setYear(null); setKind(null) }}
                          className="text-sm text-[var(--accent)] hover:underline">Clear filters</button>
                : undefined}
            />
          ) : (
            <div style={{ height: totalHeight, position: 'relative' }}>
              {virtualizer.getVirtualItems().map((v) => {
                const row: Row<Entry> = rows[v.index]
                return (
                  <div
                    key={v.key}
                    className="absolute left-0 flex"
                    style={{ top: row.top, height: row.height, gap: GAP }}
                  >
                    {row.items.map((placed) => (
                      <Tile
                        key={placed.item.tweet.id + placed.item.index}
                        entry={placed.item}
                        width={placed.width}
                        height={placed.height}
                        handle={store.meta.handle}
                        onOpen={() => setItem(`${placed.item.tweet.id}:${placed.item.index}`, true)}
                      />
                    ))}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {openIndex >= 0 && (
        <Lightbox
          entries={entries}
          at={openIndex}
          handle={store.meta.handle}
          onClose={() => setItem(null)}
          onMove={(next) => {
            const e = entries[next]
            if (e) setItem(`${e.tweet.id}:${e.index}`, false)
          }}
        />
      )}
    </div>
  )
}
