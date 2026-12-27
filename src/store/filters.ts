import { emptyFilters, type Filters, type SortOrder } from './TweetStore.ts'
import type { TweetKind } from '../archive/types.ts'

const DAY_MS = 86_400_000

/** URL params to Filters. The URL is the source of truth, not component state. */
export function filtersFromParams(params: URLSearchParams): Filters {
  const f = emptyFilters()
  f.query = params.get('q') ?? ''
  const kinds = params.get('kind')
  if (kinds) f.kinds = new Set(kinds.split(',') as TweetKind[])
  const from = params.get('from'), to = params.get('to')
  if (from) f.from = Date.parse(from)
  // The bound is inclusive and a date names a whole day, so it ends at the
  // day's last millisecond. Midnight would drop everything posted that day.
  if (to) f.to = Date.parse(to) + DAY_MS - 1
  const media = params.get('media')
  if (media === 'yes') f.hasMedia = true
  if (media === 'no') f.hasMedia = false
  f.mentions = params.get('mentions')
  f.hashtag = params.get('tag')
  f.domain = params.get('domain')
  f.lang = params.get('lang')
  f.client = params.get('client')
  const min = params.get('minlikes')
  if (min) f.minLikes = Number(min)
  const weekday = params.get('weekday')
  if (weekday !== null && weekday !== '') f.weekday = Number(weekday)
  const hour = params.get('hour')
  if (hour) {
    const [a, b] = hour.split('-')
    f.hourFrom = Number(a)
    f.hourTo = b === undefined ? Number(a) : Number(b)
  }
  f.useUtc = params.get('tz') === 'utc'
  f.sort = (params.get('sort') as SortOrder) ?? 'newest'
  return f
}
