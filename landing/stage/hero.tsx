import { Stage } from './kit/stage'
import { Window } from './kit/window'
import type { Act } from './kit/act'
import type { Layout } from './kit/looks'
import field from './field.jpg'
import sunset from './sunset.jpg'
import './hero.css'

/*
  The one gesture almanak is about: the hand takes the playhead and pulls it
  from this month back to the first one, and the posts travel with it. The
  loop ends the way a reader would end it, by dragging back to now.

  The photographs are CC0, from Poly Haven (venice_sunset, spruit_sunrise).
  The posts are invented.

  Everything on screen is a function of `at`, the playhead's place in months,
  so the bars, the figures and the list can never disagree with the hand.
*/

type S = { at: number }

const FIRST = 2        // March 2019, counted in months from January 2019
const LAST = 91        // August 2026
const MONTHS = 92

const NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December']

type Post = { month: number; date: string; text: string; likes: number; photo?: string }

const POSTS: Post[] = [
  { month: 91, date: 'Aug 19, 2026', text: 'Shut down the last of the old servers today.', likes: 111 },
  { month: 91, date: 'Aug 10, 2026', text: 'Worth waking up early for.', likes: 342, photo: field },
  { month: 82, date: 'Nov 3, 2025', text: 'Rewrote the parser. Again.', likes: 86 },
  { month: 65, date: 'Jun 14, 2024', text: 'Do you also name branches after lunch?', likes: 57 },
  { month: 44, date: 'Sep 8, 2022', text: 'Conference wifi, day two. Send help.', likes: 203 },
  { month: 27, date: 'Apr 21, 2021', text: 'The plant on my desk outlived the project.', likes: 421 },
  { month: 13, date: 'Feb 5, 2020', text: 'Learning Rust. Ask me tomorrow.', likes: 18 },
  { month: 2, date: 'Mar 24, 2019', text: 'First week in the new city.', likes: 64, photo: sunset },
  { month: 2, date: 'Mar 2, 2019', text: 'So this is Twitter.', likes: 2 },
]

/** Posts per month: a slow swell with a quiet stretch in it, the same every run. */
const COUNTS = Array.from({ length: MONTHS }, (_, i) => {
  if (i < FIRST) return 0
  if (i === FIRST) return 9
  if (i === LAST) return 16
  if (i >= 29 && i <= 31) return i === 30 ? 1 : 3
  const swell = 24 + 17 * Math.sin((i - 20) / 15) + 8 * Math.sin(i / 3.1)
  const grain = ((i * 7919) % 17) - 6
  return Math.max(6, Math.round(swell + grain))
})
const PEAK = Math.max(...COUNTS)

type Size = {
  width: number; height: number; inset: number; row: number; photo: number
  list: number; bars: number
}
const SIZE: Record<Layout, Size> = {
  wide: { width: 1180, height: 560, inset: 24, row: 90, photo: 182, list: 398, bars: 76 },
  compact: { width: 358, height: 508, inset: 16, row: 84, photo: 112, list: 308, bars: 56 },
}
const PHOTO_GAP = 12

const heightOf = (post: Post, size: Size) => size.row + (post.photo ? size.photo + PHOTO_GAP : 0)

/** How far the list has travelled when the playhead is at a given month. */
function travel(at: number, size: Size): number {
  const stops: { month: number; y: number }[] = []
  let y = 0
  for (const post of POSTS) {
    if (stops.at(-1)?.month !== post.month) stops.push({ month: post.month, y })
    y += heightOf(post, size)
  }
  for (let i = 1; i < stops.length; i++) {
    const newer = stops[i - 1]!
    const older = stops[i]!
    if (at >= older.month) {
      const t = (newer.month - at) / (newer.month - older.month)
      return newer.y + (older.y - newer.y) * Math.max(0, t)
    }
  }
  return stops.at(-1)!.y
}

/** Empty ground beside the posts, so a waiting cursor covers nothing. */
const REST = {
  wide: { at: 'rest', x: 0.94, y: 0.62 },
  compact: { at: 'rest', x: 0.86, y: 0.2 },
}

const xOf = (at: number, width: number) => ((at + 0.5) / MONTHS) * width

async function script(a: Act<S>) {
  const rail = a.rect('rail')
  const point = (month: number) => ({ x: rail.x + xOf(month, rail.width), y: rail.y + rail.height * 0.55 })
  const follow = (pt: { x: number }) => {
    const at = ((pt.x - rail.x) / rail.width) * MONTHS - 0.5
    a.put({ at: Math.min(LAST, Math.max(FIRST, at)) })
  }
  const straight = (t: number, from: { x: number; y: number }, to: { x: number; y: number }) =>
    ({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t })

  await a.wait(900)
  await a.move(point(LAST), { duration: 800 })
  await a.wait(150)
  a.mark('back')
  await a.drag(point(FIRST), follow, { duration: 3800, path: straight })
  a.put({ at: FIRST })
  a.mark('first')
  await a.wait(2600)
  a.mark('return')
  await a.drag(point(LAST), follow, { duration: 2400, path: straight })
  a.put({ at: LAST })
  await a.wait(300)
  await a.move(REST[a.layout], { duration: 700 })
  await a.wait(500)
}

function Figures({ month }: { month: number }) {
  const total = COUNTS[month]!
  const replies = Math.round(total * 0.3)
  const threads = Math.round(total * 0.2)
  const kinds = [
    { name: 'Posts', count: total - replies - threads, kind: 'post' },
    { name: 'Threads', count: threads, kind: 'thread' },
    { name: 'Replies', count: replies, kind: 'reply' },
  ]
  return (
    <div className="al-side">
      <div className="al-spans">
        <span>Year</span><span data-on>Month</span><span>Week</span><span>Day</span>
      </div>
      <div className="al-month">{NAMES[month % 12]} {2019 + Math.floor(month / 12)}</div>
      <div className="al-total">{total}</div>
      <div className="al-mix">
        {kinds.map((k) => <span key={k.kind} data-kind={k.kind} style={{ flexGrow: k.count }} />)}
      </div>
      <div className="al-kinds">
        {kinds.map((k) => (
          <div key={k.kind} className="al-kind">
            <span className="al-swatch" data-kind={k.kind} />
            <span>{k.name}</span>
            <span className="al-num">{k.count}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function Scene({ at, layout }: { at: number; layout: Layout }) {
  const size = SIZE[layout]
  const month = Math.round(at)
  const year = 2019 + Math.floor(month / 12)
  const rail = size.width - size.inset * 2
  const compact = layout === 'compact'

  return (
    <Window
      className="al-window"
      lights="grey"
      lead={
        <div className="al-tabs">
          <span data-on>Timeline</span>
          <span>Threads</span>
          <span>Gallery</span>
          {!compact && <span>Analysis</span>}
        </div>
      }
      style={{ position: 'absolute', left: 0, top: 0, width: size.width, height: size.height }}
    >
      <div className="al-app">
        {compact && (
          <div className="al-bar">
            <span className="al-month">{NAMES[month % 12]} {year}</span>
            <span className="al-num">{COUNTS[month]}</span>
          </div>
        )}
        <div className="al-main" style={{ height: size.list }}>
          {!compact && <Figures month={month} />}
          <div className="al-list" data-crop data-target="rest">
            <div className="al-track" style={{ transform: `translate3d(0, ${-travel(at, size)}px, 0)` }}>
              {POSTS.map((post) => (
                <div key={post.date} className="al-post" style={{ height: heightOf(post, size) }}>
                  <div className="al-text">{post.text}</div>
                  {post.photo && <img src={post.photo} alt="" style={{ height: size.photo, marginTop: PHOTO_GAP }} />}
                  <div className="al-meta">{post.date}<span>♥ {post.likes}</span></div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="al-scrub" style={{ paddingInline: size.inset }}>
          <div className="al-rail" data-target="rail" style={{ height: size.bars }}>
            {COUNTS.map((n, i) => (
              <span key={i} className="al-col" data-on={i === month || undefined}
                    style={{ height: `${(n / PEAK) * 100}%` }} />
            ))}
            <span className="al-head" data-cursor="open" style={{ transform: `translate3d(${xOf(at, rail)}px, 0, 0)` }} />
          </div>
          <div className="al-years">
            {Array.from({ length: 8 }, (_, i) => (
              <span key={i} data-on={2019 + i === year || undefined} style={{ left: `${((i * 12) / MONTHS) * 100}%` }}>
                {compact ? `’${19 + i}` : 2019 + i}
              </span>
            ))}
          </div>
        </div>
      </div>
    </Window>
  )
}

export function Hero() {
  return (
    <Stage<S>
      width={SIZE.wide.width}
      height={SIZE.wide.height}
      compact={{ below: 720, width: SIZE.compact.width, height: SIZE.compact.height }}
      theme="dark"
      fidelity="realistic"
      accent="#1d9bf0"
      initial={{ at: LAST }}
      poster={{ at: FIRST }}
      script={script}
      cursor={{ at: REST }}
      className="al"
    >
      {(s, _rect, layout) => <Scene at={s.at} layout={layout} />}
    </Stage>
  )
}
