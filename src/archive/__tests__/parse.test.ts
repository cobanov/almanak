/** The whole parse, against an in-memory export. */

import { describe, it, expect } from 'vitest'
import { parseArchive } from '../parse.ts'
import { ArchiveError, describeError } from '../errors.ts'
import { ZipSource, type ArchiveSource } from '../source.ts'
import { assertReadableDataFile } from '../dm-guard.ts'

const assign = (name: string, value: unknown) =>
  new TextEncoder().encode(`window.${name} = ${JSON.stringify(value)}`)

const tweet = (id: string, created_at: string) => ({
  tweet: { id_str: id, created_at, full_text: `tweet ${id}`, favorite_count: '0', retweet_count: '0', source: '', lang: 'en' },
})

function manifest(counts: number[]) {
  return assign('__THAR_CONFIG', {
    userInfo: { accountId: '1', userName: 'me', displayName: 'Me' },
    archiveInfo: { sizeBytes: '1', generationDate: '2024-01-02T00:00:00.000Z', isPartialArchive: false, maxPartSizeBytes: '1' },
    dataTypes: { tweets: { files: counts.map((count, i) => ({
      fileName: `data/tweets${i ? `-part${i}` : ''}.js`, globalName: `YTD.tweets.part${i}`, count: String(count),
    })) } },
  })
}

/** Goes through the real guard, as every real source does. */
function source(files: Record<string, Uint8Array>): ArchiveSource {
  return {
    kind: 'zip', label: 'test',
    list: async () => Object.keys(files),
    readData: async (name) => { assertReadableDataFile(`data/${name}`); return files[name] },
    listMedia: async () => [],
    readMedia: async () => new Blob(),
  }
}

describe('split exports', () => {
  const part0 = assign('YTD.tweets.part0', [tweet('3', 'Sun Dec 31 15:00:00 +0000 2023')])
  const part1 = assign('YTD.tweets.part1', [tweet('2', 'Tue Mar 02 15:00:00 +0000 2010')])
  const part10 = assign('YTD.tweets.part10', [tweet('1', 'Mon Mar 01 15:00:00 +0000 2010')])

  it('reads every part of a large account, not only the first', async () => {
    const parsed = await parseArchive(source({
      'manifest.js': manifest([1, 1, 1]),
      'tweets.js': part0, 'tweets-part1.js': part1, 'tweets-part10.js': part10,
    }))
    expect(parsed.tweets.map((t) => t.id)).toEqual(['1', '2', '3'])
    expect(parsed.meta.missingTweets).toBe(0)
  })

  it('reports tweets the manifest lists and the export does not hold', async () => {
    const parsed = await parseArchive(source({ 'manifest.js': manifest([1, 40]), 'tweets.js': part0 }))
    expect(parsed.meta.missingTweets).toBe(40)
  })
})

describe('failures', () => {
  it('says what to do when the file is not a ZIP', async () => {
    const error = await ZipSource.open(new File(['not a zip'], 'export.zip')).catch((e) => e)
    expect(error).toBeInstanceOf(ArchiveError)
    expect(error.message).toContain('export.zip')
    expect(describeError(error).nextStep).toMatch(/download the export/i)
  })

  it('gives any other failure a next step too', () => {
    expect(describeError(new Error('boom'))).toMatchObject({ message: 'boom', nextStep: expect.stringMatching(/\w/) })
    expect(describeError(undefined).message).toMatch(/could not be read/)
  })
})
