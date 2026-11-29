import { masterVersions } from './masterVersions'
import type { CatalogSong } from './songCatalog'
import { createChartMatcher, type SongFilters } from './songFilters'

export const sortOptions = [
  { value: 'version', label: '収録バージョン' },
  { value: 'title', label: '曲名' },
  { value: 'level', label: '譜面レベル' },
  { value: 'scoreRate', label: 'スコア率' },
  { value: 'lastPlayed', label: '最終プレー日時' },
] as const

export type SongSort = {
  key: (typeof sortOptions)[number]['value']
  direction: 'asc' | 'desc'
}

const defaultSort: SongSort = { key: 'version', direction: 'asc' }
const storageKey = 'infinitas-records.searchSort'
const versionOrder = new Map(masterVersions.map(({ id }, index) => [id, index]))
const titleOrder = new Intl.Collator('ja', { numeric: true, sensitivity: 'base' })

export function readSongSort(): SongSort {
  try {
    const saved: Partial<SongSort> | null = JSON.parse(window.localStorage.getItem(storageKey) ?? 'null')
    return {
      key: sortOptions.find(({ value }) => value === saved?.key)?.value ?? defaultSort.key,
      direction: saved?.direction === 'desc' ? 'desc' : defaultSort.direction,
    }
  } catch {
    return defaultSort
  }
}

export function saveSongSort(sort: SongSort) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(sort))
  } catch {
    // The current sort remains available when storage is disabled.
  }
}

type Chart = NonNullable<CatalogSong['charts'][number]>

const chartValues = {
  level: (chart: Chart) => chart.level,
  scoreRate: ({ score, notes }: Chart) =>
    score !== null && notes && score <= notes * 2 ? score / (notes * 2) : null,
  lastPlayed: ({ lastPlayed }: Chart) =>
    lastPlayed === null ? null : Number(lastPlayed.replace(/\D/g, '').padEnd(14, '0')),
}

export function sortSongs(songs: CatalogSong[], filters: SongFilters, { key, direction }: SongSort) {
  const sign = direction === 'asc' ? 1 : -1
  if (key === 'title') {
    return songs.toSorted((a, b) => sign * titleOrder.compare(a.title, b.title))
  }

  const matchesChart = createChartMatcher(filters)
  const entries = songs.map((song) => {
    if (key === 'version') return { song, value: versionOrder.get(song.versionIds[0]) ?? null }

    let value: number | null = null
    for (const [index, chart] of song.charts.entries()) {
      if (!chart || (matchesChart && !matchesChart(song, chart, index))) continue
      const candidate = chartValues[key](chart)
      if (candidate !== null && (value === null || sign * (candidate - value) < 0)) {
        value = candidate
      }
    }
    return { song, value }
  })

  entries.sort((a, b) => {
    if (a.value === null) return b.value === null ? 0 : 1
    if (b.value === null) return -1
    return sign * (a.value - b.value)
  })
  return entries.map(({ song }) => song)
}
