import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { IDBFactory } from 'fake-indexeddb'
import { gunzipSync, gzipSync, unzipSync } from 'fflate'
import Papa from 'papaparse'
import { build, createServer } from 'vite'

const difficulties = ['BEGINNER', 'NORMAL', 'HYPER', 'ANOTHER', 'LEGGENDARIA']
const fields = ['スコア', '最終スコア更新時刻', 'ミスカウント', 'クリアタイプ', 'プレー回数', '最終プレー日時']
const savedAt = Date.UTC(2025, 0, 1)
const encoder = new TextEncoder()
let server
let csvModule
let store

function fixture({ beginner = true, lamp = 'HARD CLEAR', title = 'TEST SONG', artist = 'TEST ARTIST', score = '100' } = {}) {
  const charts = beginner ? difficulties : difficulties.slice(1)
  return Papa.unparse([
    ['バージョン', 'タイトル', 'アーティスト', ...charts.flatMap((chart) => fields.map((field) => `${chart} ${field}`))],
    ['1st style', title, artist, ...charts.flatMap(() => [score, '---', '---', lamp, '1', '---'])],
  ])
}

before(async () => {
  globalThis.indexedDB = new IDBFactory()
  server = await createServer({ server: { middlewareMode: true, watch: null }, appType: 'custom', logLevel: 'error' })
  csvModule = await server.ssrLoadModule('/src/pages/data/snapshotCsv.ts')
  store = await server.ssrLoadModule('/src/pages/data/snapshotStore.ts')
})

after(async () => {
  await server?.close()
})

test('取り込みと楽曲の読み取りで同じクリアタイプを使う', async () => {
  const { readPlayRecords } = await server.ssrLoadModule('/src/pages/search/songCatalog.ts')
  const csv = fixture({ lamp: 'FULLCOMBO CLEAR' })
  assert.equal(csvModule.validateCsv(csv, 'SP'), 1)
  const [record] = [...readPlayRecords(csv).values()].flat()
  assert.equal(record.charts.normal.lamp, 'FC')

  const invalid = fixture({ lamp: 'UNKNOWN_TEST_STATUS' })
  assert.throws(() => csvModule.validateCsv(invalid, 'SP'), /データ行 1/)
  // Previously saved data with an unknown lamp can still be displayed.
  const [legacy] = [...readPlayRecords(invalid).values()].flat()
  assert.equal(legacy.charts.normal.lamp, null)
})

test('ファイルとテキストで明らかな SP・DP の不一致を検出する', async () => {
  const text = fixture()
  await assert.rejects(() => csvModule.prepareSnapshots({ text }, 'DP'), /SP のCSV/)
  await assert.rejects(() => csvModule.prepareSnapshots({ files: [new File([text], 'renamed.csv')] }, 'DP'), /SP のCSV/)
  const dp = fixture({ beginner: false })
  assert.equal(csvModule.validateCsv(dp, 'DP'), 1)
  assert.equal(csvModule.validateCsv(dp, 'SP'), 1)
  await assert.rejects(() => csvModule.prepareSnapshots({ files: [new File([dp], 'sample_dp_score.csv')] }, 'SP'), /DP のCSV/)
})

test('DJ LEVELの全ランク境界と差分の切り替わりを判定する', async () => {
  const { getDjLevel, getDjLevelThresholds } = await server.ssrLoadModule('/src/pages/search/djLevel.ts')
  const ranks = ['F', 'E', 'D', 'C', 'B', 'A', 'AA', 'AAA']
  for (const [index, rank] of ranks.slice(1).entries()) {
    const boundary = (index + 2) * 20
    assert.equal(getDjLevel(boundary - 1, 90).rank, ranks[index])
    assert.equal(getDjLevel(boundary, 90).rank, rank)
  }
  assert.deepEqual(getDjLevel(0, 90), { rank: 'F', difference: 'F+0000' })
  assert.deepEqual(getDjLevel(149, 90), { rank: 'AA', difference: 'AA+0009' })
  assert.deepEqual(getDjLevel(150, 90), { rank: 'AA', difference: 'AAA-0010' })
  assert.deepEqual(getDjLevel(160, 90), { rank: 'AAA', difference: 'AAA+0000' })
  assert.deepEqual(getDjLevel(169, 90), { rank: 'AAA', difference: 'AAA+0009' })
  assert.deepEqual(getDjLevel(170, 90), { rank: 'AAA', difference: 'MAX-0010' })
  assert.deepEqual(getDjLevel(180, 90), { rank: 'AAA', difference: 'MAX-0000' })
  assert.deepEqual(getDjLevel(243, 137), { rank: 'AA', difference: 'AAA-0001' })
  assert.deepEqual(getDjLevelThresholds(274).slice(-3), [
    { label: 'A', score: 183 },
    { label: 'AA', score: 214 },
    { label: 'AAA', score: 244 },
  ])
  assert.equal(getDjLevel(null, 90), null)
  assert.equal(getDjLevel(100, null), null)
  assert.equal(getDjLevel(181, 90), null)
})

test('保存済みCSVのスコアをSP・DPそれぞれの総ノーツ数で評価する', async () => {
  const { buildSongCatalog, readPlayRecords } = await server.ssrLoadModule('/src/pages/search/songCatalog.ts')
  for (const [style, notes, rank, difference] of [
    ['SP', 442, 'AA', 'AAA-0016'],
    ['DP', 409, 'AAA', 'AAA+0042'],
  ]) {
    const records = readPlayRecords(fixture({ beginner: style === 'SP', title: 'GRADIUSIC CYBER', artist: 'TAKA', score: '770' }))
    const catalog = buildSongCatalog(style, records)
    const chart = catalog.find((song) => song.title === 'GRADIUSIC CYBER').charts[1]
    assert.equal(chart.notes, notes)
    assert.deepEqual(chart.djLevel, { rank, difference })
    const unplayed = catalog.find((song) => song.title === 'GAMBOL').charts[1]
    assert.equal(unplayed.notes, 137)
    assert.equal(unplayed.djLevel, null)
  }
})

test('楽曲詳細のSP・DP切り替えで対応する譜面とCSVだけを使う', async () => {
  const { buildSongCatalog, buildSongForPlayStyle, findSongPlayRecord, readPlayRecords } =
    await server.ssrLoadModule('/src/pages/search/songCatalog.ts')
  for (const [title, artist, notes] of [['GRADIUSIC CYBER', 'TAKA', 409], ['TEST SONG', 'TEST ARTIST', null]]) {
    const sp = readPlayRecords(fixture({ title, artist, score: '770' }))
    const source = buildSongCatalog('SP', sp).find((song) => song.title === title)
    const dp = fixture({ beginner: false, title, artist, score: '690' })
    const current = buildSongForPlayStyle(source, 'DP', findSongPlayRecord(source, readPlayRecords(dp, source)))
    const expected = buildSongCatalog('DP', readPlayRecords(dp)).find((song) => song.title === title)

    assert.deepEqual(current.charts, expected.charts)
    assert.equal(current.charts[0], null)
    assert.equal(current.charts[1].notes, notes)
    assert.equal(current.charts[1].score, 690)
    assert.equal(source.charts[1].score, 770)
    const blankChart = buildSongForPlayStyle(source, 'DP').charts[1]
    assert.equal(blankChart?.score ?? null, null)
    assert.equal(blankChart?.notes ?? null, notes)
  }
})

test('DJ LEVELと難易度の絞り込みを同じ譜面に適用する', async () => {
  const { buildSongCatalog, readPlayRecords } = await server.ssrLoadModule('/src/pages/search/songCatalog.ts')
  const { defaultFilters, filterSongs } = await server.ssrLoadModule('/src/pages/search/songFilters.ts')
  const records = readPlayRecords(fixture({ title: 'GRADIUSIC CYBER', artist: 'TAKA', score: '770' }))
  const songs = buildSongCatalog('SP', records)
  const filter = (djLevels, difficulties = []) =>
    filterSongs(songs, { ...defaultFilters, djLevels, difficulties }, 'title', '').map(({ title }) => title)

  assert.deepEqual(filter(['AA'], ['normal']), ['GRADIUSIC CYBER'])
  assert.deepEqual(filter(['AA'], ['hyper']), [])
  assert.deepEqual(filter(['AAA', 'AA']), ['GRADIUSIC CYBER'])
  assert.deepEqual(filter(['F']), [])
})

test('楽曲を昇順・降順で並べ替え、値がない曲を末尾に置く', async () => {
  const { sortSongs } = await server.ssrLoadModule('/src/pages/search/songSort.ts')
  const { defaultFilters } = await server.ssrLoadModule('/src/pages/search/songFilters.ts')
  const chart = (level, score, notes, lastPlayed) => ({ level, score, notes, lastPlayed })
  const songs = [
    { title: 'C', versionIds: [], charts: [null, chart(null, null, null, null)] },
    { title: 'B', versionIds: ['iidx2'], charts: [null, chart(3, 160, 100, '2026/11/01 10:00'), chart(11, 198, 100, '2026/11/05 09:00')] },
    { title: 'A', versionIds: ['iidx1'], charts: [null, chart(5, 90, 50, '2026-11-02 10:00:00'), chart(9, 80, 100, '2026-11-03 09:00')] },
  ]
  const sorted = (key, direction, difficulties = []) =>
    sortSongs(songs, { ...defaultFilters, difficulties }, { key, direction }).map(({ title }) => title)

  assert.deepEqual(sorted('version', 'asc'), ['A', 'B', 'C'])
  assert.deepEqual(sorted('version', 'desc'), ['B', 'A', 'C'])
  assert.deepEqual(sorted('title', 'asc'), ['A', 'B', 'C'])
  assert.deepEqual(sorted('title', 'desc'), ['C', 'B', 'A'])
  assert.deepEqual(sorted('level', 'asc'), ['B', 'A', 'C'])
  assert.deepEqual(sorted('level', 'desc'), ['B', 'A', 'C'])
  assert.deepEqual(sorted('scoreRate', 'asc'), ['A', 'B', 'C'])
  assert.deepEqual(sorted('scoreRate', 'desc'), ['B', 'A', 'C'])
  assert.deepEqual(sorted('lastPlayed', 'asc'), ['B', 'A', 'C'])
  assert.deepEqual(sorted('lastPlayed', 'desc'), ['B', 'A', 'C'])
  for (const key of ['level', 'scoreRate', 'lastPlayed']) {
    assert.deepEqual(sorted(key, 'desc', ['normal']), ['A', 'B', 'C'])
  }
  assert.deepEqual(songs.map(({ title }) => title), ['C', 'B', 'A'])
})

test('v2 のプレーデータを引き継ぎ、ZIP の再取り込みでも同時刻の順序を維持する', async () => {
  const original = encoder.encode(fixture())
  const gzip = gzipSync(original)
  await new Promise((resolve, reject) => {
    const request = indexedDB.open('infinitas-records', 2)
    request.onupgradeneeded = () => {
      const records = request.result.createObjectStore('snapshots', { keyPath: 'id' })
      records.createIndex('snapshotMetadata', ['savedAt', 'id', 'playStyle', 'name', 'method', 'songCount', 'size'])
      for (const id of ['old-a', 'old-b']) {
        records.add({ id, name: `${id}.csv`, playStyle: 'SP', savedAt, songCount: 1, method: 'file', size: original.length, gzip })
      }
    }
    request.onsuccess = () => { request.result.close(); resolve() }
    request.onerror = () => reject(request.error)
  })

  const records = await store.listSnapshots()
  assert.deepEqual(records.map(({ id }) => id), ['old-b', 'old-a'])
  const stored = await store.getStoredSnapshots()
  assert.deepEqual(gunzipSync(stored[0].gzip), original)

  const { createSnapshotZip } = await server.ssrLoadModule('/src/pages/data/snapshotDownload.ts')
  const zip = unzipSync(await createSnapshotZip(stored))
  const names = Object.keys(zip)
  assert.deepEqual(names, ['old-b_2025-01-01T00-00-00-000Z.csv', 'old-a_2024-12-31T23-59-59-999Z.csv'])
  for (const bytes of Object.values(zip)) assert.deepEqual(bytes, original)

  const imported = await csvModule.prepareSnapshots({
    files: names.toReversed().map((name) => new File([zip[name]], name, { lastModified: 0 })),
  }, 'SP')
  assert.equal(await store.deleteSnapshots(records.map(({ id }) => id)), 2)
  assert.deepEqual(await store.saveSnapshots(imported, false), { saved: true, count: 2 })
  assert.deepEqual((await store.listSnapshots()).map(({ name }) => name), names)
})

test('ダッシュボードは保存済みのEXスコアをSP・DP別にレベルごとのDJ LEVELへ集計する', async () => {
  const { loadDashboardData } = await server.ssrLoadModule('/src/pages/dashboard/dashboardAnalytics.ts')
  for (const [style, level, rank] of [['SP', 5, 'AA'], ['DP', 4, 'AAA']]) {
    const { data: [header, row] } = Papa.parse(fixture({ beginner: style === 'SP', title: 'GRADIUSIC CYBER', artist: 'TAKA', score: '770', lamp: 'FAILED' }))
    for (const difficulty of difficulties.filter((difficulty) => difficulty !== 'NORMAL')) {
      if (!header.includes(`${difficulty} スコア`)) continue
      row[header.indexOf(`${difficulty} スコア`)] = '0'
      row[header.indexOf(`${difficulty} プレー回数`)] = '0'
      row[header.indexOf(`${difficulty} クリアタイプ`)] = 'NO PLAY'
    }
    const [snapshot] = await csvModule.prepareSnapshots({ text: Papa.unparse([header, row]) }, style)
    assert.deepEqual(await store.saveSnapshots([snapshot], false), { saved: true, count: 1 })
    try {
      const { data } = await loadDashboardData(style, new AbortController().signal)
      const scores = data.levelScores[level - 1]
      assert.equal(scores[rank], 1)
      assert.equal(data.levelClear[level - 1].FAILED, 1)
      assert.ok(scores.UNRATED > 0)
      const ratedCount = data.levelScores.reduce((sum, counts) =>
        sum + Object.values(counts).reduce((total, count) => total + count, 0) - counts.UNRATED, 0)
      assert.equal(ratedCount, 1)
    } finally {
      await store.deleteSnapshots([snapshot.id])
    }
  }
})

test('同じソースでビルドした場合は同じアセット名になる', async () => {
  async function assetNames() {
    const result = await build({ logLevel: 'error', build: { write: false } })
    return result.output.map(({ fileName }) => fileName).sort()
  }
  assert.deepEqual(await assetNames(), await assetNames())
})

test('各ページの HTML は対応するページのチャンクだけを先読みする', async () => {
  const { output } = await build({ logLevel: 'error', build: { write: false } })
  const entries = ['DashboardPage', 'SearchPage', 'DataPage']
  const htmlFiles = ['index.html', 'search.html', 'data.html']
  for (const [index, fileName] of htmlFiles.entries()) {
    const html = output.find((asset) => asset.fileName === fileName).source
    const pagePreloads = [...html.matchAll(/rel="modulepreload"[^>]*href="\/assets\/(DashboardPage|SearchPage|DataPage)-[^"]+\.js"/g)]
    assert.deepEqual(pagePreloads.map((match) => match[1]), [entries[index]])
  }
})
