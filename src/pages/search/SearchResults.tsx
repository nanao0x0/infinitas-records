import {
  memo,
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { Virtuoso } from "react-virtuoso";
import {
  DIFFICULTY_KEYS,
  type DifficultyKey,
} from "../../../data/versions/constants";
import { SearchResultsLoading } from "./SearchResultsLoading";
import { difficulties, lamps } from "./searchPresentation";
import type { CatalogSong } from "./songCatalog";
import { sortOptions, type SongSort } from "./songSort";

const views = [
  { value: "list", label: "リスト", icon: "lists" },
  { value: "card", label: "カード", icon: "grid_view" },
] as const;
const displayOptions = [
  { key: "lamp", label: "クリアランプ" },
  { key: "djLevel", label: "DJ LEVEL" },
  { key: "songDetails", label: "補足情報" },
] as const;
type DisplayField = (typeof displayOptions)[number]["key"];
type ChartVisibility = Record<DisplayField, boolean>;
const visibilityStorageKey = "infinitas-records.searchChartVisibility";

function readChartVisibility(): ChartVisibility {
  try {
    const saved: Partial<ChartVisibility> | null = JSON.parse(
      window.localStorage.getItem(visibilityStorageKey) ?? "null",
    );
    return {
      lamp: saved?.lamp !== false,
      djLevel: saved?.djLevel !== false,
      songDetails: saved?.songDetails !== false,
    };
  } catch {
    return { lamp: true, djLevel: true, songDetails: true };
  }
}

const listColumns =
  "grid grid-cols-[minmax(0,1fr)_360px] items-center gap-4 px-4 md:grid-cols-[minmax(0,1fr)_400px]";
const listFocusClass =
  "outline-none [-webkit-tap-highlight-color:transparent] focus-visible:-outline-offset-2 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-zinc-500 dark:focus-visible:outline-zinc-400";
const panelClass =
  "rounded-md border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-800";
const selectedClass =
  "bg-zinc-500 text-white dark:bg-zinc-100 dark:text-zinc-800";
const idleClass =
  "text-zinc-800 hover:bg-zinc-100 dark:text-zinc-100 dark:hover:bg-zinc-700";
const toolbarControlClass =
  "h-9 rounded-sm border border-zinc-200 bg-white text-xs font-bold text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100";
// Reserve roughly one card's height until the browser has measured it.
const cardRendering =
  "[content-visibility:auto] [contain-intrinsic-block-size:auto_206px] sm:[contain-intrinsic-block-size:auto_223px]";

type OpenSong = (song: CatalogSong, difficulty?: DifficultyKey) => void;
type ResultItemProps = { onOpenSong: OpenSong; visibility: ChartVisibility };

function ChartCells({
  song,
  card,
  onOpenSong,
  visibility,
}: {
  song: CatalogSong;
  card: boolean;
} & ResultItemProps) {
  return (
    <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
      {difficulties.map((difficulty, index) => {
        const chart = song.charts[index];
        const lamp = visibility.lamp && chart?.lamp ? lamps[chart.lamp] : null;
        const rank = visibility.djLevel ? chart?.djLevel?.rank : undefined;
        return (
          <button
            key={difficulty.key}
            type="button"
            disabled={!chart}
            aria-haspopup={chart ? "dialog" : undefined}
            aria-label={`${song.title} ${difficulty.name}${rank ? ` DJ LEVEL ${rank}` : ""}`}
            onClick={(event) => {
              event.stopPropagation();
              onOpenSong(song, DIFFICULTY_KEYS[index]);
            }}
            className={`flex min-w-0 flex-col items-center rounded-md ${card ? "gap-1.5 p-1.5 sm:gap-2 sm:p-2" : "gap-1 px-1 py-1.5 sm:px-1.5"} ${
              chart
                ? "cursor-pointer border border-transparent bg-zinc-100 transition-all hover:-translate-y-0.5 hover:border-zinc-300 hover:bg-zinc-200/80 dark:bg-zinc-900 dark:hover:border-zinc-600 dark:hover:bg-zinc-800"
                : "pointer-events-none bg-zinc-100/60 opacity-35 grayscale dark:bg-zinc-900/40"
            }`}
          >
            <span
              className={`flex items-center gap-1 ${card ? "w-full justify-between" : "justify-center"}`}
            >
              <span
                className={`rounded py-0.5 leading-none font-bold text-white ${card ? "px-1.5 text-xs" : "px-1 text-[11px]"} ${chart ? difficulty.dot : "bg-zinc-400 dark:bg-zinc-600"}`}
              >
                {difficulty.key}
              </span>
              <span
                title={chart && chart.level == null ? "レベル不明" : undefined}
                className={`leading-none font-bold tabular-nums ${card ? "text-sm sm:text-base" : "text-xs sm:text-sm"} ${chart ? "text-zinc-800 dark:text-zinc-50" : "text-zinc-400 dark:text-zinc-500"}`}
              >
                {chart ? (chart.level ?? "?") : "-"}
              </span>
            </span>
            {visibility.lamp && (
              <span
                title={chart && !lamp ? "クリアタイプ不明" : undefined}
                className={`inline-flex items-center gap-1 rounded-full border border-zinc-200 px-1.5 py-0.5 text-[11px] font-bold sm:px-2 sm:text-xs dark:border-transparent ${card ? "" : "w-full justify-center"} ${
                  lamp
                    ? `bg-white dark:bg-zinc-950/70 ${lamp.text}`
                    : "bg-white/60 text-zinc-400 dark:bg-zinc-950/40 dark:text-zinc-500"
                }`}
              >
                <span
                  className={`size-1.5 shrink-0 rounded-full sm:size-2 ${lamp?.dot ?? "bg-zinc-300 dark:bg-zinc-600"}`}
                />
                {lamp?.short ?? (chart ? "?" : "--")}
              </span>
            )}
            {rank && (
              <span className="text-[11px] font-bold text-zinc-700 sm:text-xs dark:text-zinc-200">
                {rank}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function SongTitle({
  song,
  card,
  onOpenSong,
}: {
  song: CatalogSong;
  card: boolean;
  onOpenSong: OpenSong;
}) {
  return (
    <>
      <h3
        title={song.title}
        className={`truncate font-bold dark:text-zinc-50 ${card ? "text-base text-zinc-800 sm:text-lg" : "text-sm text-zinc-900 sm:text-base"}`}
      >
        <button
          type="button"
          aria-haspopup="dialog"
          className="block max-w-full cursor-pointer truncate text-left"
          onClick={(event) => {
            event.stopPropagation();
            onOpenSong(song);
          }}
        >
          {song.title}
        </button>
      </h3>
      <p
        title={song.artist}
        className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400"
      >
        {song.artist}
      </p>
    </>
  );
}

function SongDetails({ song, card }: { song: CatalogSong; card: boolean }) {
  const bpm = (
    <>
      {song.bpm}
      {song.charts.map(
        (chart, index) =>
          chart?.bpm &&
          chart.bpm !== song.bpm && (
            <span
              key={difficulties[index].key}
              title={`${difficulties[index].name}限定BPM`}
              className={`ml-1.5 font-bold ${difficulties[index].text}`}
            >
              {chart.bpm}
            </span>
          ),
      )}
    </>
  );
  return (
    <dl
      className={`grid grid-cols-2 gap-3 ${card ? "mb-3" : "mt-1.5 text-xs sm:mt-2.5"}`}
    >
      {[
        ["ジャンル", song.genre],
        ["BPM", bpm],
      ].map(([label, value], index) => (
        <div key={index} className="min-w-0 truncate">
          <dt
            className={
              card
                ? "text-xs text-zinc-500 dark:text-zinc-400"
                : "mr-1 inline text-zinc-400 dark:text-zinc-500"
            }
          >
            {label}
          </dt>
          <dd
            className={`font-medium tabular-nums ${card ? "truncate text-sm text-zinc-800 dark:text-zinc-200" : "inline text-zinc-700 dark:text-zinc-300"}`}
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const SongItem = memo(function SongItem({
  song,
  card,
  onOpenSong,
  visibility,
  virtual = false,
}: {
  song: CatalogSong;
  card: boolean;
  virtual?: boolean;
} & ResultItemProps) {
  if (card) {
    return (
      <article
        className={`${panelClass} ${virtual ? "" : cardRendering} w-full min-w-0 cursor-pointer dark:shadow-lg`}
        onClick={() => onOpenSong(song)}
      >
        <div className="border-b border-zinc-200 p-3 dark:border-zinc-700">
          <SongTitle song={song} card onOpenSong={onOpenSong} />
        </div>
        <div className="p-3">
          {visibility.songDetails && <SongDetails song={song} card />}
          <ChartCells
            song={song}
            card
            onOpenSong={onOpenSong}
            visibility={visibility}
          />
        </div>
      </article>
    );
  }

  return (
    <article
      className={`${listColumns} cursor-pointer py-2.5 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-700/40`}
      onClick={() => onOpenSong(song)}
    >
      <div className="min-w-0">
        <SongTitle song={song} card={false} onOpenSong={onOpenSong} />
        {visibility.songDetails && <SongDetails song={song} card={false} />}
      </div>
      <ChartCells
        song={song}
        card={false}
        onOpenSong={onOpenSong}
        visibility={visibility}
      />
    </article>
  );
});

type VersionGroup = { version: string | null; songs: CatalogSong[] };
const virtualizationThreshold = 32;

function VersionHeading({
  version,
  count,
}: {
  version: string;
  count: number;
}) {
  return (
    <div className="mb-2.5 flex items-center gap-2.5">
      <h2 className="text-xs font-bold text-zinc-700 dark:text-zinc-200">
        {version}
      </h2>
      <span className="text-xs text-zinc-500 dark:text-zinc-400">
        {count}曲
      </span>
      <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
    </div>
  );
}

function CardGroup({
  version,
  songs,
  ...itemProps
}: VersionGroup & ResultItemProps) {
  return (
    <div>
      {version !== null && <VersionHeading version={version} count={songs.length} />}
      <div className="@container">
        <div className="grid grid-cols-1 gap-3 @[760px]:grid-cols-2 @[1140px]:grid-cols-3">
          {songs.map((song) => (
            <SongItem key={song.id} song={song} card {...itemProps} />
          ))}
        </div>
      </div>
    </div>
  );
}

function ListColumnHeading() {
  return (
    <div
      className={`${listColumns} bg-zinc-50 py-2 text-xs font-bold dark:bg-zinc-900/60`}
    >
      <div className="text-zinc-500 dark:text-zinc-400">楽曲情報</div>
      <div className="grid grid-cols-5 gap-1.5 text-center">
        {difficulties.map(({ key, label, text }) => (
          <span key={key} className={text}>
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

function ShortSongList({
  groups,
  ...itemProps
}: { groups: VersionGroup[] } & ResultItemProps) {
  return (
    <div className="space-y-6">
      {groups.map(({ version, songs }) => (
        <div key={version ?? "all"}>
          {version !== null && <VersionHeading version={version} count={songs.length} />}
          <div
            className={`${panelClass} ${listFocusClass} overflow-x-auto`}
            tabIndex={0}
            role="region"
            aria-label={version === null ? "楽曲一覧" : `${version}の楽曲一覧`}
          >
            <div className="min-w-[680px] divide-y divide-zinc-200 dark:divide-zinc-700">
              <ListColumnHeading />
              {songs.map((song) => (
                <SongItem
                  key={song.id}
                  song={song}
                  card={false}
                  {...itemProps}
                />
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function VirtualSongList({
  groups,
  card,
  ...itemProps
}: { groups: VersionGroup[]; card: boolean } & ResultItemProps) {
  const [scrollParent, setScrollParent] = useState<HTMLElement | null>();
  const [columns, setColumns] = useState<number>();
  const container = useRef<HTMLDivElement>(null);
  const { items, groupLayout } = useMemo(
    () => ({
      items: groups.flatMap(({ version, songs }, groupIndex) => [
        ...(version !== null || !card
          ? [{ type: "heading" as const, id: `heading:${version}`, version, count: songs.length, groupIndex }]
          : []),
        ...(card
          ? Array.from(
              { length: Math.ceil(songs.length / (columns ?? 1)) },
              (_, index) => {
                const start = index * (columns ?? 1);
                const end = start + (columns ?? 1);
                return {
                  type: "cards" as const,
                  id: `cards:${songs[start].id}`,
                  songs: songs.slice(start, end),
                  lastInGroup: end >= songs.length,
                };
              },
            )
          : songs.map((song, index) => ({
              type: "song" as const,
              id: song.id,
              song,
              lastInGroup: index === songs.length - 1,
            }))),
      ]),
      // Reset cached group heights when filtering changes where the headers fall.
      groupLayout: JSON.stringify(
        groups.map(({ version, songs }) => [version, songs.length]),
      ),
    }),
    [groups, card, columns],
  );

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 48rem)");
    function updateScrollParent() {
      setScrollParent(
        desktop.matches ? document.getElementById("main-content") : null,
      );
    }
    updateScrollParent();
    desktop.addEventListener("change", updateScrollParent);
    return () => desktop.removeEventListener("change", updateScrollParent);
  }, []);

  useEffect(() => {
    const element = container.current;
    if (!card || !element) return;

    function updateColumns(width: number) {
      setColumns(width >= 1140 ? 3 : width >= 760 ? 2 : 1);
    }

    updateColumns(element.clientWidth);
    const observer = new ResizeObserver(([entry]) =>
      updateColumns(entry.contentRect.width),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [card]);

  const ready = scrollParent !== undefined && (!card || columns !== undefined);

  return (
    <div
      ref={container}
      className={card ? "min-w-0" : `${listFocusClass} min-w-0 overflow-x-auto overflow-y-hidden`}
      tabIndex={card ? undefined : 0}
      role="region"
      aria-label={card ? "楽曲カード" : "楽曲一覧"}
      data-virtualized-list
    >
      {!ready ? (
        <SearchResultsLoading />
      ) : (
        <Virtuoso
          key={`${scrollParent ? "desktop" : "mobile"}:${card ? columns : "list"}:${groupLayout}`}
          className={card ? undefined : "min-w-[680px]"}
          data={items}
          customScrollParent={scrollParent ?? undefined}
          useWindowScroll={scrollParent === null}
          initialItemCount={Math.min(10, items.length)}
          defaultItemHeight={card ? 206 : 88}
          increaseViewportBy={240}
          computeItemKey={(_index, item) => item.id}
          itemContent={(_index, item) => {
            if (item.type === "heading") {
              return (
                <div className={item.groupIndex > 0 ? "pt-6" : undefined}>
                  {item.version !== null && <VersionHeading version={item.version} count={item.count} />}
                  {!card && (
                    <div className="overflow-hidden rounded-t-md border border-zinc-200 dark:border-zinc-700">
                      <ListColumnHeading />
                    </div>
                  )}
                </div>
              );
            }
            if (item.type === "cards") {
              return (
                <div
                  className={`grid gap-3 ${item.lastInGroup ? "" : "pb-3"}`}
                  style={{
                    gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                  }}
                >
                  {item.songs.map((song) => (
                    <SongItem
                      key={song.id}
                      song={song}
                      card
                      virtual
                      {...itemProps}
                    />
                  ))}
                </div>
              );
            }
            return (
              <div
                className={`border-x border-b border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-800 ${item.lastInGroup ? "overflow-hidden rounded-b-md" : ""}`}
              >
                <SongItem song={item.song} card={false} {...itemProps} />
              </div>
            );
          }}
        />
      )}
    </div>
  );
}

const ResultList = memo(function ResultList({
  songs,
  card,
  groupByVersion,
  ...itemProps
}: {
  songs: CatalogSong[];
  card: boolean;
  groupByVersion: boolean;
} & ResultItemProps) {
  const groups = useMemo<VersionGroup[]>(() => {
    if (!groupByVersion) return [{ version: null, songs }];
    const byVersion = new Map<string, CatalogSong[]>();
    for (const song of songs) {
      const group = byVersion.get(song.version);
      if (group) group.push(song);
      else byVersion.set(song.version, [song]);
    }
    return Array.from(byVersion, ([version, songs]) => ({ version, songs }));
  }, [songs, groupByVersion]);

  if (songs.length === 0) {
    return (
      <p
        className={`${panelClass} p-8 text-center text-sm text-zinc-500 dark:text-zinc-400`}
      >
        条件に一致する楽曲が見つかりませんでした。
      </p>
    );
  }

  if (card && songs.length <= virtualizationThreshold) {
    return (
      <div className="space-y-6">
        {groups.map((group) => (
          <CardGroup key={group.version ?? "all"} {...group} {...itemProps} />
        ))}
      </div>
    );
  }
  return songs.length <= virtualizationThreshold ? (
    <ShortSongList groups={groups} {...itemProps} />
  ) : (
    <VirtualSongList
      key={card ? "cards" : "list"}
      groups={groups}
      card={card}
      {...itemProps}
    />
  );
});
export const SearchResults = memo(function SearchResults({
  songs,
  total,
  loading,
  onOpenSong,
  sort,
  appliedSort,
  onSortChange,
}: {
  songs: CatalogSong[];
  total: number;
  loading: boolean;
  onOpenSong: OpenSong;
  sort: SongSort;
  appliedSort: SongSort;
  onSortChange: (sort: SongSort) => void;
}) {
  const [view, setView] = useState<(typeof views)[number]["value"]>("list");
  const [visibility, setVisibility] = useState(readChartVisibility);
  const deferredView = useDeferredValue(view);
  const displayOptionsId = useId();
  const descending = sort.direction === "desc";

  function updateVisibility(field: DisplayField, checked: boolean) {
    const next = { ...visibility, [field]: checked };
    setVisibility(next);
    try {
      window.localStorage.setItem(visibilityStorageKey, JSON.stringify(next));
    } catch {
      // Keep the current selection for this session if storage is unavailable.
    }
  }

  if (loading) return <SearchResultsLoading />;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-2 text-sm text-zinc-600 dark:text-zinc-300">
          <span>
            検索結果:{" "}
            <strong className="text-base font-bold text-zinc-900 tabular-nums dark:text-zinc-50">
              {songs.length.toLocaleString("ja-JP")}
            </strong>{" "}
            曲
          </span>
          <span className="text-zinc-300 dark:text-zinc-600">/</span>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            全{" "}
            <span className="font-medium tabular-nums">
              {total.toLocaleString("ja-JP")}
            </span>{" "}
            曲
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className={`${toolbarControlClass} flex items-stretch`}>
            <select
              id="song-sort"
              aria-label="並び順"
              className={`cursor-pointer appearance-none rounded-l-sm bg-transparent px-2 dark:[color-scheme:dark] ${idleClass}`}
              value={sort.key}
              onChange={(event) =>
                onSortChange({ ...sort, key: event.target.value as SongSort["key"] })
              }
            >
              {sortOptions.map(({ value, label }) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <button
              type="button"
              aria-label="降順で並べる"
              aria-pressed={descending}
              title={descending ? "降順（クリックで昇順）" : "昇順（クリックで降順）"}
              className={`grid w-8 cursor-pointer place-items-center rounded-r-sm border-l border-zinc-200 dark:border-zinc-700 ${idleClass}`}
              onClick={() => onSortChange({ ...sort, direction: descending ? "asc" : "desc" })}
            >
              <span
                className={`material-symbols-outlined text-base! ${descending ? "rotate-90" : "-rotate-90"}`}
                aria-hidden="true"
              >
                arrow_forward
              </span>
            </button>
          </div>
          <button
            type="button"
            aria-label="表示項目"
            title="表示項目"
            popoverTarget={displayOptionsId}
            className={`${toolbarControlClass} ${idleClass} flex cursor-pointer items-center gap-1 px-2 sm:px-2.5`}
          >
            <span className="material-symbols-outlined text-base!" aria-hidden="true">tune</span>
            <span className="hidden min-[360px]:inline">表示項目</span>
          </button>
          <div
            role="group"
            aria-label="検索結果の表示形式"
            className={`${toolbarControlClass} flex items-stretch gap-0.5 p-0.5`}
          >
            {views.map(({ value, label, icon }) => (
              <button
                key={value}
                type="button"
                aria-label={label}
                aria-pressed={view === value}
                title={label}
                onClick={() => setView(value)}
                className={`flex cursor-pointer items-center gap-1 rounded-sm px-1.5 transition-colors sm:px-2.5 ${view === value ? selectedClass : idleClass}`}
              >
                <span
                  className="material-symbols-outlined text-base!"
                  style={value === "card" ? { fontVariationSettings: '"FILL" 1' } : undefined}
                  aria-hidden="true"
                >
                  {icon}
                </span>
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div
        id={displayOptionsId}
        popover="auto"
        role="group"
        aria-label="表示項目"
        className={`${panelClass} search-display-popover fixed w-44 max-w-[calc(100vw-2rem)] p-3 text-xs font-medium text-zinc-700 shadow-lg dark:text-zinc-200`}
      >
        <div className="space-y-2">
          {displayOptions.map(({ key, label }) => (
            <label key={key} className="flex cursor-pointer items-center justify-between gap-2">
              {label}
              <span className="relative inline-flex">
                <input
                  type="checkbox"
                  role="switch"
                  className="peer sr-only"
                  checked={visibility[key]}
                  onChange={(event) => updateVisibility(key, event.target.checked)}
                />
                <span
                  aria-hidden="true"
                  className="h-5 w-9 rounded-full bg-zinc-300 transition-colors peer-checked:bg-sky-600 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 dark:bg-zinc-700 dark:peer-checked:bg-sky-500"
                />
                <span
                  aria-hidden="true"
                  className="absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-4"
                />
              </span>
            </label>
          ))}
        </div>
      </div>
      <ResultList
        key={`${appliedSort.key}:${appliedSort.direction}`}
        songs={songs}
        card={deferredView === "card"}
        groupByVersion={appliedSort.key === "version"}
        onOpenSong={onOpenSong}
        visibility={visibility}
      />
    </>
  );
});
