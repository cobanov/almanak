/**
 * A scrolling list of tweets that only draws the ones on screen.
 *
 * A year of the reference archive is 2,846 tweets. Drawing them all took half
 * a second and asked for 800 pictures at once, more than the media loader
 * keeps, so the earliest were released before anyone scrolled to them.
 */

import { useEffect, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import type { Tweet } from '../archive/types.ts'
import { TweetView } from './TweetView.tsx'

export function TweetList({ tweets, handle, highlight, reveal }: {
  tweets: Tweet[]
  handle: string
  highlight?: string
  /** Scroll to this tweet and flash it. A new object asks again. */
  reveal?: { id: string } | null
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [flash, setFlash] = useState<string | null>(null)

  const virtualizer = useVirtualizer({
    count: tweets.length,
    getScrollElement: () => scrollRef.current,
    getItemKey: (i) => tweets[i].id,
    estimateSize: () => 140,
    overscan: 6,
  })

  // A different list starts at its top, not where the last one was left.
  useEffect(() => {
    const at = reveal ? tweets.findIndex((t) => t.id === reveal.id) : -1
    if (at < 0) return void virtualizer.scrollToOffset(0)
    virtualizer.scrollToIndex(at, { align: 'center' })
    setFlash(tweets[at].id)
  }, [tweets, reveal, virtualizer])

  return (
    <div ref={scrollRef} className="flex-1 min-h-0 overflow-auto">
      <div className="max-w-2xl mx-auto relative" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map((row) => {
          const tweet = tweets[row.index]
          return (
            <div
              key={row.key}
              ref={virtualizer.measureElement}
              data-index={row.index}
              className={`absolute top-0 left-0 w-full ${flash === tweet.id ? 'flash' : ''}`}
              onAnimationEnd={() => setFlash(null)}
              style={{ transform: `translateY(${row.start}px)` }}
            >
              <TweetView tweet={tweet} handle={handle} highlight={highlight} />
            </div>
          )
        })}
      </div>
    </div>
  )
}
