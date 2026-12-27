/** Save whatever list is on screen, in its current order. */

import { useState } from 'react'
import type { Tweet } from '../archive/types.ts'
import { useStore, useMedia } from '../app/state.tsx'
import { exportJson, exportCsv, exportMarkdown, exportPage } from '../export/exporters.ts'

export function SaveAs({ tweets, title }: { tweets: Tweet[]; title: string }) {
  const { handle } = useStore().meta
  const media = useMedia()
  const [busy, setBusy] = useState(false)

  const save = async (format: string) => {
    const name = `${handle}-${tweets.length}-tweets`
    if (format === 'json') exportJson(tweets, handle, name)
    if (format === 'csv') exportCsv(tweets, handle, name)
    if (format === 'markdown') exportMarkdown(tweets, handle, name)
    if (format === 'page') {
      setBusy(true)
      try { await exportPage(tweets, { handle, title, name }, media) } finally { setBusy(false) }
    }
  }

  return (
    <select
      value="" disabled={busy || tweets.length === 0}
      onChange={(e) => void save(e.target.value)}
      aria-label="Save these tweets as a file"
      className="bg-transparent border border-[var(--edge)] rounded-sm px-1.5 py-1 w-20 text-[var(--text-dim)] disabled:opacity-40"
    >
      <option value="" disabled>{busy ? 'saving' : 'save as'}</option>
      <option value="page">Web page (HTML)</option>
      <option value="markdown">Markdown</option>
      <option value="csv">CSV</option>
      <option value="json">JSON</option>
    </select>
  )
}
