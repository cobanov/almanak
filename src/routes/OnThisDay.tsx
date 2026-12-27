/**
 * What you posted on this date, in every year the archive covers.
 *
 * Opens on today, so there is something new here each time you come back to an
 * archive that itself never changes.
 */

import { useMemo } from 'react'
import { useStore } from '../app/state.tsx'
import { useParam, useNavigate } from '../app/router.ts'
import { onThisDay, nearestDay, stepDay, dayOf, dayKey, parseDay, type CalendarDay } from '../analytics/onThisDay.ts'
import { TweetView } from '../ui/TweetView.tsx'
import { Button, Empty, Num } from '../ui/primitives.tsx'

const dayFmt = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'long' })
/** Any leap year will do: only the day and month are shown. */
const dayLabel = ({ month, day }: CalendarDay) => dayFmt.format(new Date(2024, month, day))

function yearsAgo(year: number): string {
  const n = new Date().getFullYear() - year
  return n <= 0 ? 'this year' : n === 1 ? 'a year ago' : `${n} years ago`
}

export function OnThisDay() {
  const store = useStore()
  const navigate = useNavigate()
  const [dayParam, setDay] = useParam('day')
  const [replies, setReplies] = useParam('replies')

  const today = dayKey(dayOf(Date.now()))
  const key = parseDay(dayParam) ? dayParam : today
  const day = useMemo(() => parseDay(key)!, [key])
  const showReplies = replies === 'yes'

  const readable = useMemo(
    () => (showReplies ? store.tweets : store.tweets.filter((t) => t.kind !== 'reply')),
    [store, showReplies],
  )
  const years = useMemo(() => onThisDay(readable, day), [readable, day])
  const replyCount = useMemo(
    () => onThisDay(store.tweets, day).flatMap((y) => y.tweets).filter((t) => t.kind === 'reply').length,
    [store, day],
  )
  const next = useMemo(
    () => (years.length === 0 ? nearestDay(readable, day, 1) : null),
    [years, readable, day],
  )

  const go = (d: CalendarDay) => setDay(dayKey(d) === today ? null : dayKey(d), true)

  return (
    <div className="h-full overflow-auto flex flex-col">
      <header className="sticky top-0 z-10 bg-[var(--bg)] border-b border-[var(--edge)] w-full">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-2 text-xs">
          <button onClick={() => go(stepDay(day, -1))} aria-label="Previous day"
                  className="px-2 py-1 text-sm text-[var(--text-dim)] hover:text-[var(--accent)]">‹</button>
          <h1 className="display text-lg">{dayLabel(day)}</h1>
          <button onClick={() => go(stepDay(day, 1))} aria-label="Next day"
                  className="px-2 py-1 text-sm text-[var(--text-dim)] hover:text-[var(--accent)]">›</button>
          {key !== today && <Button onClick={() => setDay(null, true)} className="!py-1 !text-xs">Today</Button>}
          <button
            onClick={() => setReplies(showReplies ? null : 'yes')}
            aria-pressed={showReplies}
            className={`ml-auto hover:text-[var(--text)] ${showReplies ? 'text-[var(--accent)]' : 'text-[var(--text-dim)]'}`}
          >
            replies (<Num value={replyCount} />) {showReplies ? 'shown' : 'hidden'}
          </button>
        </div>
      </header>

      {years.length === 0 ? (
        <div className="flex-1">
          <Empty
            title={replyCount > 0
              ? `Only replies on ${dayLabel(day)}, in any year.`
              : `Nothing on ${dayLabel(day)}, in any year.`}
            action={next && (
              <button onClick={() => go(next)} className="text-sm text-[var(--accent)] hover:underline">
                Go to {dayLabel(next)}
              </button>
            )}
          />
        </div>
      ) : (
        <div className="max-w-2xl mx-auto w-full pb-8">
          {years.map(({ year, tweets }) => (
            <section key={year}>
              <h2 className="px-4 pt-6 pb-2 flex items-baseline gap-2 text-xs text-[var(--text-dim)]
                             border-b border-[var(--edge)]">
                <span data-numeric className="text-base text-[var(--accent)]">{year}</span>
                {yearsAgo(year)}
                <span className="ml-auto"><Num value={tweets.length} /> {tweets.length === 1 ? 'tweet' : 'tweets'}</span>
              </h2>
              {tweets.map((t) => (
                <TweetView
                  key={t.id} tweet={t} handle={store.meta.handle}
                  onOpenMedia={(id, i) => navigate('gallery', new URLSearchParams({ item: `${id}:${i}` }))}
                />
              ))}
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
