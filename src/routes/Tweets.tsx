/**
 * The searchable list. Every filter round-trips through the URL, so a link
 * carries the exact view it was copied from and the back button works.
 */

import { useMemo, useState, useDeferredValue } from 'react'
import { useStore } from '../app/state.tsx'
import { useLocation, useParam, useNavigate } from '../app/router.ts'
import { filtersFromParams } from '../store/filters.ts'
import { yearOf } from '../store/calendar.ts'
import { TweetList } from '../ui/TweetList.tsx'
import { SaveAs } from '../ui/SaveAs.tsx'
import { Chip, Empty, Num } from '../ui/primitives.tsx'
import type { TweetKind } from '../archive/types.ts'

const KINDS: TweetKind[] = ['post', 'thread', 'reply', 'quote', 'retweet']
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Params the folded panel holds, counted so a hidden filter still shows. */
const PANEL = ['from', 'to', 'client', 'lang']
/** Params that are not filters: how the list is ordered, and the open picture. */
const NOT_FILTERS = new Set(['sort', 'item', 'tz'])

const FIELD = 'bg-transparent border border-[var(--edge)] rounded-sm px-1.5 py-1 text-[var(--text-dim)]'

const hourLabel = (h: number, minutes = '00') => `${String(h).padStart(2, '0')}:${minutes}`

export function Tweets() {
  const store = useStore()
  const { params } = useLocation()
  const navigate = useNavigate()
  const [query, setQuery] = useParam('q')
  const [panelOpen, setPanelOpen] = useState(() => window.innerWidth >= 640)

  // Deferred so typing stays responsive while a large result set re-renders.
  // Opening a picture is not a new search, so it must not reset the list.
  const search = new URLSearchParams(params)
  search.delete('item')
  const deferredParams = useDeferredValue(search.toString())
  const filters = useMemo(
    () => filtersFromParams(new URLSearchParams(deferredParams)),
    [deferredParams],
  )
  const results = useMemo(() => store.query(filters), [store, filters])

  const update = (change: Record<string, string | null>) => {
    const p = new URLSearchParams(window.location.hash.split('?')[1] ?? '')
    for (const [key, value] of Object.entries(change)) {
      if (value) p.set(key, value)
      else p.delete(key)
    }
    navigate('tweets', p, true)
  }

  const toggleKind = (kind: TweetKind) => {
    const active = new Set(filters.kinds)
    if (!active.delete(kind)) active.add(kind)
    update({ kind: [...active].join(',') })
  }

  const facets = store.facets()
  const archiveYears = useMemo(() => {
    const first = yearOf(store.meta.firstAt)
    return Array.from({ length: yearOf(store.meta.lastAt) - first + 1 }, (_, i) => first + i)
  }, [store])

  // Filters that only arrive by link, from Analysis or the timeline. Without a
  // chip the list is silently narrower than its controls say.
  const linked: { label: string; clear: string[] }[] = []
  if (filters.mentions) linked.push({ label: `mentions @${filters.mentions}`, clear: ['mentions'] })
  if (filters.hashtag) linked.push({ label: `#${filters.hashtag}`, clear: ['tag'] })
  if (filters.domain) linked.push({ label: `links to ${filters.domain}`, clear: ['domain'] })
  if (filters.minLikes !== null) linked.push({ label: `${filters.minLikes}+ likes`, clear: ['minlikes'] })
  if (filters.weekday !== null || filters.hourFrom !== null) {
    const { weekday, hourFrom, hourTo } = filters
    const hours = hourFrom === null ? ''
      : hourTo !== null && hourTo !== hourFrom ? `${hourLabel(hourFrom)}–${hourLabel(hourTo, '59')}`
      : hourLabel(hourFrom)
    linked.push({
      label: [weekday !== null && WEEKDAYS[weekday], hours, filters.useUtc && 'UTC'].filter(Boolean).join(' '),
      clear: ['weekday', 'hour', 'tz'],
    })
  }

  const inPanel = PANEL.filter((key) => params.has(key)).length
  const anyFilter = [...params.keys()].some((k) => !NOT_FILTERS.has(k))
  const clearAll = () => navigate('tweets', new URLSearchParams(), true)

  return (
    <div className="h-full flex flex-col">
      <div className="border-b border-[var(--edge)]">
        <div className="max-w-2xl mx-auto px-4 py-3 space-y-2.5 text-xs">
          <div className="flex gap-2 items-center">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              type="search"
              aria-label="Search tweets"
              placeholder='Search, or try "exact phrase", -word, from:2023'
              className="flex-1 min-w-0 bg-[var(--surface)] border border-[var(--edge)] rounded-sm px-3 py-2
                         text-base sm:text-sm text-ellipsis focus:border-[var(--accent)] outline-none"
            />
            <select
              value={filters.sort}
              onChange={(e) => update({ sort: e.target.value })}
              aria-label="Order"
              className="bg-[var(--surface)] border border-[var(--edge)] rounded-sm px-2 py-2 text-sm w-28 sm:w-auto"
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="most-liked">Most liked</option>
              <option value="most-retweeted">Most retweeted</option>
            </select>
          </div>

          <div className="flex gap-1.5 items-center overflow-x-auto">
            {KINDS.map((kind) => (
              <Chip key={kind} active={filters.kinds.has(kind)} onClick={() => toggleKind(kind)}>{kind}</Chip>
            ))}
            <span className="w-px h-4 bg-[var(--edge)] mx-1 shrink-0" />
            <Chip active={filters.hasMedia === true}
                  onClick={() => update({ media: filters.hasMedia === true ? null : 'yes' })}>
              media
            </Chip>
          </div>

          {panelOpen && (
            <div className="space-y-2">
              <div className="flex gap-1.5 overflow-x-auto">
                {archiveYears.map((y) => {
                  const active = params.get('from') === `${y}-01-01` && params.get('to') === `${y}-12-31`
                  return (
                    <Chip key={y} active={active} className="tnum"
                          onClick={() => update(active ? { from: null, to: null }
                                                       : { from: `${y}-01-01`, to: `${y}-12-31` })}>
                      {y}
                    </Chip>
                  )
                })}
              </div>
              <div className="flex gap-1.5 flex-wrap items-center">
                <span className="flex gap-1.5 items-center w-full sm:w-auto">
                  <input type="date" value={params.get('from') ?? ''} aria-label="From date"
                         onChange={(e) => update({ from: e.target.value })}
                         className={`${FIELD} tnum flex-1 sm:flex-none min-w-0`} />
                  <span className="text-[var(--text-dim)]">to</span>
                  <input type="date" value={params.get('to') ?? ''} aria-label="To date"
                         onChange={(e) => update({ to: e.target.value })}
                         className={`${FIELD} tnum flex-1 sm:flex-none min-w-0`} />
                </span>
                <select value={filters.client ?? ''} onChange={(e) => update({ client: e.target.value })}
                        aria-label="Client" className={`${FIELD} flex-1 min-w-0`}>
                  <option value="">any client</option>
                  {facets.clients.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select value={filters.lang ?? ''} onChange={(e) => update({ lang: e.target.value })}
                        aria-label="Language" className={`${FIELD} flex-1 min-w-0`}>
                  <option value="">any language</option>
                  {facets.langs.slice(0, 12).map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
            </div>
          )}

          <div className="flex gap-x-2 gap-y-1.5 flex-wrap items-center text-[var(--text-dim)]">
            <span><Num value={results.length} /> of <Num value={store.meta.tweetCount} /></span>
            {linked.map(({ label, clear }) => (
              <Chip key={label} active aria-label={`Remove filter: ${label}`}
                    onClick={() => update(Object.fromEntries(clear.map((k) => [k, null])))}>
                {label} ×
              </Chip>
            ))}
            {anyFilter && (
              <button onClick={clearAll} className="px-1 hover:text-[var(--accent)]">clear all</button>
            )}
            <button
              onClick={() => setPanelOpen(!panelOpen)}
              aria-expanded={panelOpen}
              className={`ml-auto hover:text-[var(--accent)] ${inPanel > 0 && !panelOpen ? 'text-[var(--accent)]' : ''}`}
            >
              {panelOpen ? 'fewer filters' : inPanel > 0 ? `more filters (${inPanel})` : 'more filters'}
            </button>
            <SaveAs tweets={results} title={query ? `“${query}” by @${store.meta.handle}` : `Tweets by @${store.meta.handle}`} />
          </div>
        </div>
      </div>

      {results.length === 0 ? (
        <Empty
          title={query ? `Nothing matches “${query}”.` : 'No tweets match these filters.'}
          action={<button onClick={clearAll} className="text-sm text-[var(--accent)] hover:underline">Clear all filters</button>}
        />
      ) : (
        <TweetList tweets={results} handle={store.meta.handle} highlight={filters.query} />
      )}
    </div>
  )
}
