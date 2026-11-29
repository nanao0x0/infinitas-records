import { useEffect, useState } from 'react'
import { gunzipSync } from 'fflate'
import { DIFFICULTY_KEYS, type DifficultyKey } from '../../../data/versions/constants'
import { decodeCsv } from '../../pages/data/playCsv'
import { getStoredSnapshot, listSnapshots } from '../../pages/data/snapshotStore'
import { buildSongForPlayStyle, findSongPlayRecord, readPlayRecords, type CatalogSong } from '../../pages/search/songCatalog'
import type { PlayStyle } from '../../settings/playStyle'

export type ScorePoint = { savedAt: number; score: number }
type SongHistory = Partial<Record<DifficultyKey, ScorePoint[]>>
type HistoryResult = { scores: SongHistory; failed: boolean }
type LatestResult = { song: CatalogSong; failed: boolean }
type DetailResult = {
  source: CatalogSong
  playStyle: PlayStyle
  latest?: LatestResult
  history?: HistoryResult
}

export function useSongDetailData(source: CatalogSong, playStyle: PlayStyle, initialPlayStyle: PlayStyle) {
  const alternate = playStyle !== initialPlayStyle
  const [result, setResult] = useState<DetailResult>()

  useEffect(() => {
    let active = true
    let latest: LatestResult | undefined

    function publishLatest(record?: ReturnType<typeof findSongPlayRecord>, failed = false) {
      if (!alternate || !active) return
      latest = { song: buildSongForPlayStyle(source, playStyle, record), failed }
      setResult({ source, playStyle, latest })
    }

    async function loadData() {
      const scores: SongHistory = {}
      let failed = false
      try {
        const snapshots = (await listSnapshots()).filter((snapshot) => snapshot.playStyle === playStyle)
        if (!snapshots.length) publishLatest()
        for (const [index, { id }] of snapshots.entries()) {
          if (!active) return
          try {
            const snapshot = await getStoredSnapshot(id)
            if (!active) return
            if (!snapshot) {
              if (index === 0) publishLatest(undefined, true)
              continue
            }
            const csv = decodeCsv(gunzipSync(snapshot.gzip))
            const record = findSongPlayRecord(source, readPlayRecords(csv, source))
            if (index === 0) publishLatest(record)
            for (const difficulty of DIFFICULTY_KEYS) {
              const score = record?.charts[difficulty]?.score
              if (score != null) (scores[difficulty] ??= []).push({ savedAt: snapshot.savedAt, score })
            }
          } catch {
            failed = true
            if (index === 0 && !latest) publishLatest(undefined, true)
          }
        }
      } catch {
        failed = true
        if (!latest) publishLatest(undefined, true)
      }
      if (!active) return
      // Start with the latest chart data, then present the history oldest first.
      for (const points of Object.values(scores)) points.reverse()
      setResult({ source, playStyle, latest, history: { scores, failed } })
    }

    void loadData()
    return () => { active = false }
  }, [source, playStyle, alternate])

  const current = result?.source === source && result.playStyle === playStyle ? result : undefined
  return {
    song: alternate ? current?.latest?.song : source,
    failed: current?.latest?.failed ?? false,
    history: current?.history,
  }
}
