/**
 * Exports. Everything is built in the tab and handed to the browser as a blob;
 * nothing is uploaded and no service is contacted.
 */

import type { Tweet, ArchiveMeta } from '../archive/types.ts'
import type { MediaLoader } from '../media/loader.ts'
import { plainText, repliedTo, statusUrl } from '../archive/segments.ts'
import { bucketStart, dayNumber, isoDay, yearOf } from '../store/calendar.ts'
import { renderPage } from './page.ts'

function save(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  // Revoke on the next turn: revoking synchronously can cancel the download.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const stamp = () => isoDay(Date.now())

export function exportJson(tweets: Tweet[], handle: string, name = handle) {
  const payload = tweets.map((t) => ({
    id: t.id, at: new Date(t.at).toISOString(), text: t.text, kind: t.kind,
    lang: t.lang, client: t.client, likes: t.likes, retweets: t.retweets,
    replyTo: t.replyTo, threadId: t.threadId, media: t.media.map((m) => m.file),
    url: statusUrl(handle, t.id),
  }))
  save(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
       `${name}-${stamp()}.json`)
}

const csvCell = (value: unknown) => {
  const s = String(value ?? '')
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function exportCsv(tweets: Tweet[], handle: string, name = handle) {
  const header = ['id', 'date', 'kind', 'text', 'lang', 'client', 'likes', 'retweets', 'media', 'url']
  const rows = tweets.map((t) => [
    t.id, new Date(t.at).toISOString(), t.kind, t.text, t.lang, t.client,
    t.likes, t.retweets, t.media.length, statusUrl(handle, t.id),
  ].map(csvCell).join(','))
  // BOM so Excel reads the Turkish characters correctly.
  save(new Blob(['﻿' + [header.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' }),
       `${name}-${stamp()}.csv`)
}

export function exportMarkdown(tweets: Tweet[], handle: string, name = handle) {
  const lines = [`# @${handle}`, '', `${tweets.length.toLocaleString('en')} tweets. Exported ${stamp()}.`, '']
  let lastYear = ''
  for (const t of [...tweets].sort((a, b) => a.at - b.at)) {
    const year = String(yearOf(t.at))
    if (year !== lastYear) { lines.push(`## ${year}`, ''); lastYear = year }
    const to = t.kind === 'reply' ? ` to ${repliedTo(t).map((h) => `@${h}`).join(' ')}` : ''
    lines.push(`**${isoDay(t.at)}** · [${t.kind}](${statusUrl(handle, t.id)})${to}`, '')
    lines.push(plainText(t, 'href').split('\n').map((l) => `> ${l}`).join('\n'), '')
  }
  save(new Blob([lines.join('\n')], { type: 'text/markdown' }), `${name}-${stamp()}.md`)
}

const PHOTO_TYPES: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
  gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml',
}

/** Photos stop being embedded past this, or a long list becomes a file no browser opens. */
const PAGE_PHOTO_BYTES = 40 * 1024 * 1024

function dataUri(blob: Blob, type: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    // Blobs read from a ZIP carry no type, and an untyped data URI is not an image.
    reader.readAsDataURL(new Blob([blob], { type }))
  })
}

/** One self-contained HTML file. Videos are never embedded, only linked to. */
export async function exportPage(
  tweets: Tweet[], options: { handle: string; title: string; name: string }, media: MediaLoader,
) {
  const photos = new Map<string, string>()
  let bytes = 0
  for (const item of tweets.flatMap((t) => t.media)) {
    if (item.kind !== 'photo' || !item.present || photos.has(item.file)) continue
    const type = PHOTO_TYPES[item.file.split('.').pop()?.toLowerCase() ?? '']
    const blob = type ? await media.read(item.file) : null
    if (!blob || bytes + blob.size > PAGE_PHOTO_BYTES) continue
    bytes += blob.size
    photos.set(item.file, await dataUri(blob, type))
  }
  save(new Blob([renderPage(tweets, { ...options, photos })], { type: 'text/html' }),
       `${options.name}-${stamp()}.html`)
}

/**
 * The archive poster: one mark per tweet, positioned by time, coloured by
 * kind, sized by engagement. Rows are years, columns are days within the year,
 * so the whole history reads as a single block.
 */
export async function archivePoster(tweets: Tweet[], meta: ArchiveMeta) {
  const SCALE = 3
  const W = 1200, H = 1600
  const canvas = document.createElement('canvas')
  canvas.width = W * SCALE
  canvas.height = H * SCALE
  const ctx = canvas.getContext('2d')!
  ctx.scale(SCALE, SCALE)

  const read = (name: string) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#12100e'

  const bg = read('--bg'), text = read('--text'), dim = read('--text-dim'), accent = read('--accent')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  const firstYear = yearOf(meta.firstAt)
  const lastYear = yearOf(meta.lastAt)
  const years = lastYear - firstYear + 1

  const marginX = 90, marginTop = 190, marginBottom = 110
  const gridW = W - marginX * 2
  const rowH = (H - marginTop - marginBottom) / years
  const dayW = gridW / 366

  const colors: Record<string, string> = {
    post: text, thread: accent, reply: dim,
    quote: accent, retweet: read('--danger'),
  }

  for (const t of tweets) {
    const year = yearOf(t.at)
    const dayOfYear = dayNumber(t.at) - dayNumber(bucketStart(t.at, 'year'))

    const x = marginX + dayOfYear * dayW
    const y = marginTop + (year - firstYear) * rowH + rowH / 2

    // Engagement sets size, but is capped: one viral tweet must not swamp the page.
    const weight = Math.min(1, Math.log10(1 + t.likes) / 3)
    const r = 0.7 + weight * 3.2

    ctx.globalAlpha = t.kind === 'reply' ? 0.32 : 0.8
    ctx.fillStyle = colors[t.kind] ?? text
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1

  ctx.fillStyle = dim
  ctx.font = '500 13px "IBM Plex Mono", monospace'
  for (let y = firstYear; y <= lastYear; y++) {
    ctx.fillText(String(y), 34, marginTop + (y - firstYear) * rowH + rowH / 2 + 4)
  }

  ctx.fillStyle = text
  ctx.font = '600 40px "IBM Plex Sans", sans-serif'
  ctx.fillText(`@${meta.handle}`, marginX, 92)

  ctx.fillStyle = dim
  ctx.font = '400 15px "IBM Plex Mono", monospace'
  ctx.fillText(
    `${meta.tweetCount.toLocaleString('en')} tweets · ${firstYear}–${lastYear} · one mark per tweet, sized by likes`,
    marginX, 122,
  )

  let legendX = marginX
  ctx.font = '400 12px "IBM Plex Mono", monospace'
  for (const [kind, color] of Object.entries(colors)) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(legendX + 4, H - 58, 3.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = dim
    ctx.fillText(kind, legendX + 14, H - 54)
    legendX += ctx.measureText(kind).width + 38
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (blob) save(blob, `${meta.handle}-archive-${stamp()}.png`)
}
