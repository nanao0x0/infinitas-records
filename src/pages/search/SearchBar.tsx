import { useRef } from 'react'
import type { SearchTarget } from './songFilters'

const searchTargets = [
  { value: 'title', label: '曲名', icon: 'music_note_2' },
  { value: 'artist', label: 'アーティスト', icon: 'artist' },
] as const

type SearchBarProps = {
  target: SearchTarget
  keyword: string
  onTargetChange: (target: SearchTarget) => void
  onKeywordChange: (keyword: string) => void
}

export function SearchBar({ target, keyword, onTargetChange, onKeywordChange }: SearchBarProps) {
  const keywordInput = useRef<HTMLInputElement>(null)
  const placeholder = target === 'title' ? '曲名を入力' : 'アーティスト名を入力'

  return (
    <div className="mb-2 flex items-center gap-2">
      <div role="group" aria-label="検索対象" className="flex shrink-0 rounded-sm border border-zinc-200 bg-white p-1 transition-colors dark:border-zinc-700 dark:bg-zinc-800">
        {searchTargets.map(({ value, label, icon }) => (
          <button key={value} type="button" aria-label={label} aria-pressed={value === target} onClick={() => onTargetChange(value)}
            className={`inline-flex size-8 cursor-pointer items-center justify-center rounded-sm leading-none font-bold whitespace-nowrap transition-colors md:size-auto md:p-3 md:text-sm ${value === target
              ? 'bg-zinc-500 text-white dark:bg-zinc-100 dark:text-zinc-800'
              : 'text-zinc-800 hover:bg-zinc-100 dark:text-zinc-100 dark:hover:bg-zinc-700'}`}>
            <span
              className="material-symbols-outlined text-xl! md:hidden!"
              style={value === 'artist' ? { fontVariationSettings: '"FILL" 1' } : undefined}
              aria-hidden="true"
            >
              {icon}
            </span>
            <span className="hidden md:inline">{label}</span>
          </button>
        ))}
      </div>
      <div className="relative min-w-0 flex-1">
        <input ref={keywordInput} type="text" value={keyword} onChange={(event) => onKeywordChange(event.target.value)} placeholder={placeholder} aria-label={placeholder}
          className="w-full rounded-sm border border-zinc-200 bg-white p-2.5 pr-9 text-base leading-5 text-zinc-800 transition-colors placeholder:text-zinc-400 focus:border-transparent focus:ring-2 focus:ring-zinc-500 focus:outline-none md:p-3 md:pr-9 md:leading-6 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100" />
        {keyword && (
          <button type="button" aria-label="キーワードをクリア" className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
            onClick={() => {
              onKeywordChange('')
              keywordInput.current?.focus()
            }}>
            <span className="material-symbols-outlined text-xl!" aria-hidden="true">close</span>
          </button>
        )}
      </div>
    </div>
  )
}
