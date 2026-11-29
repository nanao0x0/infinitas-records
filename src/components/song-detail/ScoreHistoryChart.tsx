import { useEffect, useMemo, useRef } from 'react'
import { CategoryScale, Chart, Filler, LinearScale, LineController, LineElement, PointElement, Tooltip } from 'chart.js'
import { getDjLevelThresholds } from '../../pages/search/djLevel'
import type { ScorePoint } from './useSongDetailData'

Chart.register(CategoryScale, LinearScale, LineController, LineElement, PointElement, Filler, Tooltip)

const date = new Intl.DateTimeFormat('ja-JP', {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
})

export function ScoreHistoryChart({ points, notes, lightColor, darkColor }: {
  points: ScorePoint[]
  notes: number | null
  lightColor: string
  darkColor: string
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const reference = useMemo(() => {
    if (notes == null || notes <= 0) return undefined
    const maxScore = notes * 2
    const thresholds = getDjLevelThresholds(maxScore)
    return {
      maxScore,
      lines: [
        ...thresholds.filter(({ label }) => label === 'A' || label === 'AA' || label === 'AAA'),
        { label: 'MAX', score: maxScore },
      ],
    }
  }, [notes])

  useEffect(() => {
    const element = canvas.current
    if (!element) return
    const dark = Boolean(element.closest('.dark'))
    const color = dark ? darkColor : lightColor
    const chart = new Chart(element, {
      type: 'line',
      data: {
        labels: points.map(({ savedAt }) => date.format(savedAt)),
        datasets: [
          { label: 'スコア', data: points.map(({ score }) => score), borderColor: color, backgroundColor: `${color}30`, borderWidth: 2, pointRadius: points.length === 1 ? 4 : 2, pointHoverRadius: 5, fill: true },
        ],
      },
      options: {
        maintainAspectRatio: false,
        animation: false,
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: { display: false, offset: points.length === 1 },
          y: reference ? {
            min: 0,
            max: reference.maxScore,
            afterBuildTicks: (axis) => {
              axis.ticks = [{ value: 0 }, ...reference.lines.map(({ score }) => ({ value: score }))]
            },
            ticks: {
              autoSkip: false,
              color: dark ? '#d4d4d8' : '#52525b',
              font: { size: 10 },
              callback: (value) => {
                if (value === 0) return '0'
                const rank = reference.lines.find(({ score }) => score === value)
                return rank ? `${rank.label} ${rank.score.toLocaleString('ja-JP')}` : ''
              },
            },
            border: { display: false, dash: [4, 4] },
            grid: { drawTicks: false, color: dark ? '#52525b' : '#d4d4d8' },
          } : { display: false, min: 0, grace: '12%' },
        },
      },
    })
    return () => chart.destroy()
  }, [points, reference, lightColor, darkColor])

  const maxLabel = reference && `MAX ${reference.maxScore.toLocaleString('ja-JP')}`
  const chartLabel = reference
    ? `保存日時別のスコア推移。${reference.lines.toReversed().map(({ label, score }) => `${label} ${score.toLocaleString('ja-JP')}`).join('、')}`
    : '保存日時別のスコア推移'

  return (
    <>
      <div className="mb-2 flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
        <span>過去スコア推移（{points.length}件）</span>
        {maxLabel && <span className="font-bold text-zinc-700 tabular-nums dark:text-zinc-200">{maxLabel}</span>}
      </div>
      <div className="rounded-md border border-zinc-200 bg-white p-3 sm:p-3.5 dark:border-zinc-700/70 dark:bg-zinc-800">
        <div className="relative h-32 w-full sm:h-36">
          <canvas ref={canvas} role="img" aria-label={chartLabel} />
        </div>
        <div className="mt-1.5 flex justify-between gap-2 text-xs text-zinc-400 dark:text-zinc-500">
          <span>{date.format(points[0].savedAt)}</span>
          {points.length > 1 && <span>{date.format(points[points.length - 1].savedAt)}</span>}
        </div>
      </div>
    </>
  )
}
