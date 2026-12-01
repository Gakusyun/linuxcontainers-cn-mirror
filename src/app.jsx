import { useEffect, useMemo, useRef, useState } from 'preact/hooks'

const SOURCES = [
  {
    id: 'tuna',
    label: 'TUNA',
    name: 'TUNA 镜像源',
    file: 'tuna-rootfs.json',
    host: 'mirrors.tuna.tsinghua.edu.cn',
    badge: '推荐',
    hint: '清华 TUNA，同步通常最早',
    dot: 'bg-mint-400',
    badgeClass: 'bg-mint-500/10 text-mint-400 ring-mint-500/25',
  },
  {
    id: 'nju',
    label: 'NJU',
    name: 'NJU 镜像源',
    file: 'nju-rootfs.json',
    host: 'mirror.nju.edu.cn',
    badge: '备用',
    hint: '南京大学，通常比 TUNA 晚一天',
    dot: 'bg-sky-400',
    badgeClass: 'bg-sky-400/10 text-sky-300 ring-sky-400/25',
  },
]

const ARCH_ORDER = ['x86_64', 'aarch64', 'armhf']
const ARCH_ALIASES = { x86_64: 'amd64 x64', aarch64: 'arm64', armhf: 'armv7' }
const ARCH_STYLES = {
  x86_64: 'bg-mint-500/10 text-mint-400 ring-mint-500/25',
  aarch64: 'bg-sky-400/10 text-sky-300 ring-sky-400/25',
  armhf: 'bg-amber-400/10 text-amber-300 ring-amber-400/25',
}

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })

const ORIGIN =
  typeof location !== 'undefined' && location.origin.startsWith('http')
    ? location.origin
    : 'https://example.com'
const BASE = (ORIGIN + import.meta.env.BASE_URL).replace(/\/+$/, '')
const EMPTY = []

function formatDate(value) {
  if (!/^\d{8}$/.test(value || '')) return value || '—'
  return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return '—'
  const units = ['B', 'KiB', 'MiB', 'GiB']
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    /* fall through to execCommand */
  }
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  } catch {
    return false
  }
}

/* ---------- icons ---------- */

function Icon({ size = 14, class: className = '', children }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      class={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

const SearchIcon = (props) => (
  <Icon {...props}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.4-3.4" />
  </Icon>
)
const XIcon = (props) => (
  <Icon {...props}>
    <path d="M18 6 6 18M6 6l12 12" />
  </Icon>
)
const CopyIcon = (props) => (
  <Icon {...props}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V6a2 2 0 0 1 2-2h9" />
  </Icon>
)
const CheckIcon = (props) => (
  <Icon {...props}>
    <path d="M20 6 9 17l-5-5" />
  </Icon>
)
const DownloadIcon = (props) => (
  <Icon {...props}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <path d="m7 10 5 5 5-5" />
    <path d="M12 15V3" />
  </Icon>
)
const ChevronDownIcon = (props) => (
  <Icon {...props}>
    <path d="m6 9 6 6 6-6" />
  </Icon>
)
const RefreshIcon = (props) => (
  <Icon {...props}>
    <path d="M21 12a9 9 0 1 1-2.64-6.36" />
    <path d="M21 3v6h-6" />
  </Icon>
)
const AlertIcon = (props) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v4M12 16h.01" />
  </Icon>
)
const TableIcon = (props) => (
  <Icon {...props}>
    <rect x="3" y="4" width="18" height="6" rx="1.5" />
    <rect x="3" y="14" width="18" height="6" rx="1.5" />
    <path d="M7 7h.01M7 17h.01" />
  </Icon>
)

/* ---------- small building blocks ---------- */

function CopyButton({ value, variant = 'solid', label = '复制' }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef()

  useEffect(() => () => clearTimeout(timer.current), [])

  async function copy() {
    const ok = await copyText(value)
    if (!ok) return
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 1600)
  }

  if (variant === 'mini') {
    return (
      <button
        type="button"
        onClick={copy}
        title={copied ? '已复制' : label}
        aria-label={label}
        class={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors ${
          copied
            ? 'border-mint-500/50 bg-mint-500/10 text-mint-400'
            : 'border-ink-700 bg-ink-850 text-ink-400 hover:border-mint-500/50 hover:text-white'
        }`}
      >
        {copied ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
      </button>
    )
  }

  if (variant === 'hash') {
    return (
      <button
        type="button"
        onClick={copy}
        title={copied ? '已复制 SHA256' : `复制 SHA256：${value}`}
        class={`inline-flex items-center gap-1.5 font-mono text-[11px] transition-colors ${
          copied ? 'text-mint-400' : 'text-ink-400 hover:text-ink-100'
        }`}
      >
        <span>{label}</span>
        {copied ? <CheckIcon size={11} /> : <CopyIcon size={11} class="opacity-60" />}
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={copy}
      class={`inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-[11.5px] font-medium transition-colors ${
        copied
          ? 'border-mint-500/50 bg-mint-500/10 text-mint-400'
          : 'border-ink-700 bg-ink-850 text-ink-200 hover:border-mint-500/50 hover:bg-ink-800 hover:text-white'
      }`}
    >
      {copied ? (
        <>
          <CheckIcon size={13} />
          已复制
        </>
      ) : (
        <>
          <CopyIcon size={13} />
          {label}
        </>
      )}
    </button>
  )
}

function Highlight({ text, tokens }) {
  if (!tokens.length) return <>{text}</>
  const pattern = new RegExp(`(${tokens.map(escapeRegExp).join('|')})`, 'gi')
  const tokenSet = new Set(tokens)
  return (
    <>
      {text.split(pattern).map((part, index) =>
        tokenSet.has(part.toLowerCase()) ? (
          <mark key={index} class="rounded-[3px] bg-mint-500/20 px-0.5 text-mint-300">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  )
}

function SortArrow({ active, dir }) {
  return (
    <span
      class={`ml-1 inline-block text-[9px] leading-none ${
        active ? 'text-mint-400' : 'text-ink-600 opacity-0 transition-opacity group-hover:opacity-100'
      }`}
    >
      {active ? (dir > 0 ? '↑' : '↓') : '↕'}
    </span>
  )
}

function chipClass(active) {
  return `inline-flex h-7 items-center rounded-full px-2.5 text-[11.5px] font-medium ring-1 ring-inset transition-colors ${
    active
      ? 'bg-mint-500/10 text-mint-400 ring-mint-500/30'
      : 'text-ink-400 ring-ink-700 hover:bg-ink-800/60 hover:text-ink-200'
  }`
}

function LoadingPanel() {
  return (
    <div class="mt-2.5 flex flex-col items-center justify-center rounded-xl border border-ink-800 bg-ink-900/40 py-24 text-center">
      <svg class="h-6 w-6 animate-spin text-mint-400" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity="0.2" stroke-width="2.5" />
        <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
      </svg>
      <p class="mt-3 text-[13px] text-ink-300">正在加载镜像清单…</p>
      <p class="mt-1 font-mono text-[11px] text-ink-500">tuna-rootfs.json · nju-rootfs.json</p>
    </div>
  )
}

function ErrorPanel({ source, error, fallback, onRetry, onSwitch }) {
  return (
    <div class="mt-2.5 flex flex-col items-center justify-center rounded-xl border border-ink-800 bg-ink-900/40 px-6 py-20 text-center">
      <span class="flex h-11 w-11 items-center justify-center rounded-full bg-red-500/10 text-red-400 ring-1 ring-red-500/25">
        <AlertIcon size={19} />
      </span>
      <p class="mt-3 text-[13.5px] font-medium text-ink-200">无法加载 {source.name}</p>
      <p class="mt-1 font-mono text-[11px] text-ink-500">{error}</p>
      <div class="mt-4 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={onRetry}
          class="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ink-700 bg-ink-850 px-3 text-[12px] text-ink-200 transition-colors hover:border-mint-500/50 hover:text-white"
        >
          <RefreshIcon size={13} />
          重新加载
        </button>
        {fallback && (
          <button
            type="button"
            onClick={onSwitch}
            class="inline-flex h-8 items-center rounded-lg border border-mint-500/40 bg-mint-500/10 px-3 text-[12px] text-mint-400 transition-colors hover:bg-mint-500/15"
          >
            切换到 {fallback.label}
          </button>
        )}
      </div>
    </div>
  )
}

function EmptyPanel({ onReset }) {
  return (
    <div class="mt-2.5 flex flex-col items-center justify-center rounded-xl border border-ink-800 bg-ink-900/40 px-6 py-20 text-center">
      <span class="flex h-11 w-11 items-center justify-center rounded-full bg-ink-850 text-ink-500 ring-1 ring-ink-700">
        <SearchIcon size={18} />
      </span>
      <p class="mt-3 text-[13.5px] font-medium text-ink-200">没有匹配的镜像</p>
      <p class="mt-1 max-w-sm text-[12px] leading-relaxed text-ink-500">
        换个关键词试试，或清除架构与发行版筛选。
      </p>
      <button
        type="button"
        onClick={onReset}
        class="mt-4 h-8 rounded-lg border border-ink-700 bg-ink-850 px-3 text-[12px] text-ink-200 transition-colors hover:border-mint-500/50 hover:text-white"
      >
        清除全部筛选
      </button>
    </div>
  )
}

/* ---------- page ---------- */

export default function App() {
  const [data, setData] = useState({})
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [source, setSource] = useState('tuna')
  const [search, setSearch] = useState('')
  const [arch, setArch] = useState('all')
  const [distro, setDistro] = useState('all')
  const [sortKey, setSortKey] = useState('name')
  const [sortDir, setSortDir] = useState(1)
  const searchRef = useRef(null)

  useEffect(() => {
    let alive = true
    setLoading(true)

    Promise.allSettled(
      SOURCES.map(async (item) => {
        const response = await fetch(`${BASE}/${item.file}`, { cache: 'no-cache' })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const json = await response.json()
        if (!Array.isArray(json)) throw new Error('清单格式无效')
        return [item.id, json]
      }),
    ).then((results) => {
      if (!alive) return
      const nextData = {}
      const nextErrors = {}
      results.forEach((result, index) => {
        const id = SOURCES[index].id
        if (result.status === 'fulfilled') nextData[id] = result.value[1]
        else nextErrors[id] = result.reason?.message || '加载失败'
      })
      setData(nextData)
      setErrors(nextErrors)
      setSource((prev) => (nextData[prev] ? prev : nextData.tuna ? 'tuna' : nextData.nju ? 'nju' : prev))
      setLoading(false)
    })

    return () => {
      alive = false
    }
  }, [reloadKey])

  useEffect(() => {
    function onKeyDown(event) {
      const target = event.target
      const typing =
        target instanceof HTMLElement &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)

      if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault()
        searchRef.current?.focus()
      } else if (event.key === 'Escape' && target === searchRef.current) {
        setSearch('')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const rows = data[source] || EMPTY
  const activeSource = SOURCES.find((item) => item.id === source) || SOURCES[0]
  const sourceError = errors[source]
  const fallbackSource = SOURCES.find((item) => item.id !== source && data[item.id])

  const tokens = useMemo(
    () => search.trim().toLowerCase().split(/\s+/).filter(Boolean),
    [search],
  )

  const archCounts = useMemo(() => {
    const counts = {}
    for (const row of rows) counts[row.architecture] = (counts[row.architecture] || 0) + 1
    return counts
  }, [rows])

  const archOptions = useMemo(() => {
    const known = ARCH_ORDER.filter((item) => archCounts[item])
    const extra = Object.keys(archCounts).filter((item) => !ARCH_ORDER.includes(item)).sort()
    return [...known, ...extra]
  }, [archCounts])

  const distroCounts = useMemo(() => {
    const counts = {}
    for (const row of rows) counts[row.distro] = (counts[row.distro] || 0) + 1
    return counts
  }, [rows])

  const distroOptions = useMemo(
    () => Object.keys(distroCounts).sort(collator.compare),
    [distroCounts],
  )

  const stats = useMemo(() => {
    if (!rows.length) return null
    let latest = ''
    for (const row of rows) if (row.build_date > latest) latest = row.build_date
    return { total: rows.length, distros: distroOptions.length, latest }
  }, [rows, distroOptions])

  const filtered = useMemo(() => {
    const matches = rows.filter((row) => {
      if (arch !== 'all' && row.architecture !== arch) return false
      if (distro !== 'all' && row.distro !== distro) return false
      if (!tokens.length) return true
      const haystack = `${row.name} ${row.distro} ${row.architecture} ${
        ARCH_ALIASES[row.architecture] || ''
      } ${row.description} ${row.build_date} ${formatDate(row.build_date)} ${row.size_bytes}`.toLowerCase()
      return tokens.every((token) => haystack.includes(token))
    })

    return matches.sort((a, b) => {
      let diff = 0
      if (sortKey === 'build_date') diff = String(a.build_date).localeCompare(String(b.build_date))
      else if (sortKey === 'size_bytes') diff = a.size_bytes - b.size_bytes
      else diff = collator.compare(a.name, b.name)
      if (diff === 0) {
        diff =
          collator.compare(a.name, b.name) ||
          ARCH_ORDER.indexOf(a.architecture) - ARCH_ORDER.indexOf(b.architecture)
      }
      return diff * sortDir
    })
  }, [rows, arch, distro, tokens, sortKey, sortDir])

  function toggleSort(key) {
    if (sortKey === key) {
      setSortDir((dir) => -dir)
    } else {
      setSortKey(key)
      setSortDir(1)
    }
  }

  function resetFilters() {
    setSearch('')
    setArch('all')
    setDistro('all')
  }

  const thBase =
    'sticky top-0 z-10 border-b border-ink-800 bg-ink-900 px-3 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-500'

  return (
    <div class="relative min-h-screen">
      <div class="pointer-events-none absolute inset-x-0 top-0 h-[380px] grid-bg" />

      <div class="relative mx-auto max-w-[1080px] px-4 py-10 sm:px-6 sm:py-14">
        <header class="flex items-center gap-3">
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-850 ring-1 ring-ink-700">
            <TableIcon size={19} class="text-mint-400" />
          </span>
          <div class="min-w-0">
            <h1 class="text-[19px] font-semibold tracking-tight text-white sm:text-[21px]">
              适用于 Droidspaces 的 linuxcontainers rootfs.json
            </h1>
            <p class="mt-0.5 text-[12px] text-ink-500">
              TUNA / NJU 国内镜像索引 · 每日自动更新 · 可在线检索发行版
            </p>
          </div>
        </header>

        {/* manifest urls: keep the original copy-paste workflow */}
        <div class="mt-7 flex items-end justify-between gap-3">
          <h2 class="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">
            Droidspaces 清单地址
          </h2>
          <span class="hidden text-[11px] text-ink-600 sm:block">复制后粘贴到 Droidspaces</span>
        </div>

        <div class="mt-2.5 grid gap-3 sm:grid-cols-2">
          {SOURCES.map((item) => {
            const url = `${BASE}/${item.file}`
            return (
              <div key={item.id} class="rounded-xl border border-ink-800 bg-ink-900/60 p-3.5">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <span class={`h-1.5 w-1.5 rounded-full ${item.dot}`} />
                    <span class="text-[12.5px] font-medium text-white">{item.name}</span>
                    <span
                      class={`rounded px-1.5 py-0.5 font-mono text-[10px] ring-1 ring-inset ${item.badgeClass}`}
                    >
                      {item.badge}
                    </span>
                  </div>
                  <code class="hidden font-mono text-[10px] text-ink-500 sm:block">{item.host}</code>
                </div>
                <div class="mt-2.5 flex items-center gap-2">
                  <code
                    class="min-w-0 flex-1 truncate rounded-lg border border-ink-700 bg-ink-950 px-2.5 py-[7px] font-mono text-[11.5px] text-ink-200"
                    title={url}
                  >
                    {url}
                  </code>
                  <CopyButton value={url} />
                </div>
              </div>
            )
          })}
        </div>

        <div class="mt-8 flex flex-wrap items-end justify-between gap-2">
          <h2 class="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">镜像目录</h2>
          {stats && (
            <p class="text-[11.5px] text-ink-500">
              {stats.total} 个镜像 · {stats.distros} 个发行版 · 最近构建{' '}
              <span class="font-mono text-ink-300">{formatDate(stats.latest)}</span>
            </p>
          )}
        </div>

        {loading ? (
          <LoadingPanel />
        ) : (
          <>
            <div class="mt-2.5 rounded-xl border border-ink-800 bg-ink-900/50 p-3 sm:p-4">
              <div class="flex flex-col gap-3 lg:flex-row lg:items-center">
                <div class="relative min-w-0 flex-1">
                  <SearchIcon
                    size={15}
                    class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-500"
                  />
                  <input
                    ref={searchRef}
                    type="text"
                    value={search}
                    onInput={(event) => setSearch(event.currentTarget.value)}
                    placeholder="搜索镜像、发行版、架构…"
                    aria-label="搜索镜像"
                    autocomplete="off"
                    spellcheck={false}
                    class="h-10 w-full rounded-lg border border-ink-700 bg-ink-950 pl-9 pr-14 text-[13px] text-ink-100 outline-none transition-colors placeholder:text-ink-500 focus:border-mint-500/50 focus:ring-2 focus:ring-mint-500/15"
                  />
                  <div class="absolute right-2 top-1/2 flex -translate-y-1/2 items-center">
                    {search ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSearch('')
                          searchRef.current?.focus()
                        }}
                        aria-label="清除搜索"
                        class="flex h-7 w-7 items-center justify-center rounded-md text-ink-500 transition-colors hover:bg-ink-800 hover:text-ink-200"
                      >
                        <XIcon size={14} />
                      </button>
                    ) : (
                      <kbd class="hidden rounded border border-ink-700 bg-ink-850 px-1.5 py-0.5 font-mono text-[10px] text-ink-500 sm:block">
                        /
                      </kbd>
                    )}
                  </div>
                </div>

                <div class="flex items-center gap-2">
                  <span class="text-[11px] text-ink-500">镜像源</span>
                  <div class="inline-flex rounded-lg border border-ink-700 bg-ink-950 p-0.5">
                    {SOURCES.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSource(item.id)}
                        title={item.hint}
                        class={`h-8 rounded-md px-3 text-[12px] font-medium transition-colors ${
                          source === item.id
                            ? 'bg-ink-800 text-mint-400'
                            : 'text-ink-400 hover:text-ink-100'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div class="mt-3 flex flex-wrap items-center gap-1.5">
                <button type="button" onClick={() => setArch('all')} class={chipClass(arch === 'all')}>
                  全部架构
                  <span class="ml-1.5 font-mono text-[10px] opacity-70">{rows.length}</span>
                </button>
                {archOptions.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setArch(item)}
                    class={chipClass(arch === item)}
                  >
                    {item}
                    <span class="ml-1.5 font-mono text-[10px] opacity-70">{archCounts[item]}</span>
                  </button>
                ))}

                <span class="mx-1 hidden h-4 w-px bg-ink-700 sm:block" />

                <div class="relative">
                  <select
                    value={distro}
                    onChange={(event) => setDistro(event.currentTarget.value)}
                    aria-label="按发行版筛选"
                    class="h-7 appearance-none rounded-full border border-ink-700 bg-ink-950 pl-3 pr-7 text-[11.5px] text-ink-300 outline-none transition-colors hover:text-ink-100 focus:border-mint-500/50"
                  >
                    <option value="all">全部发行版</option>
                    {distroOptions.map((item) => (
                      <option key={item} value={item}>
                        {item} ({distroCounts[item]})
                      </option>
                    ))}
                  </select>
                  <ChevronDownIcon
                    size={12}
                    class="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-500"
                  />
                </div>

                <span class="ml-auto text-[11.5px] text-ink-500">
                  显示 <span class="font-mono text-ink-200">{filtered.length}</span> / {rows.length}
                </span>
              </div>
            </div>

            {sourceError ? (
              <ErrorPanel
                source={activeSource}
                error={sourceError}
                fallback={fallbackSource}
                onRetry={() => setReloadKey((key) => key + 1)}
                onSwitch={() => fallbackSource && setSource(fallbackSource.id)}
              />
            ) : filtered.length === 0 ? (
              <EmptyPanel onReset={resetFilters} />
            ) : (
              <div class="mt-2.5 max-h-[65vh] overflow-auto rounded-xl border border-ink-800 bg-ink-900/40">
                <table class="w-full min-w-[820px] border-separate border-spacing-0 text-left">
                  <thead>
                    <tr>
                      <th scope="col" aria-sort={sortKey === 'name' ? (sortDir > 0 ? 'ascending' : 'descending') : 'none'} class={`${thBase} pl-4`}>
                        <button
                          type="button"
                          onClick={() => toggleSort('name')}
                          class={`group inline-flex items-center transition-colors ${
                            sortKey === 'name' ? 'text-ink-200' : 'hover:text-ink-300'
                          }`}
                        >
                          镜像
                          <SortArrow active={sortKey === 'name'} dir={sortDir} />
                        </button>
                      </th>
                      <th scope="col" class={`${thBase} w-[104px]`}>架构</th>
                      <th scope="col" aria-sort={sortKey === 'build_date' ? (sortDir > 0 ? 'ascending' : 'descending') : 'none'} class={`${thBase} w-[128px]`}>
                        <button
                          type="button"
                          onClick={() => toggleSort('build_date')}
                          class={`group inline-flex items-center transition-colors ${
                            sortKey === 'build_date' ? 'text-ink-200' : 'hover:text-ink-300'
                          }`}
                        >
                          构建日期
                          <SortArrow active={sortKey === 'build_date'} dir={sortDir} />
                        </button>
                      </th>
                      <th scope="col" aria-sort={sortKey === 'size_bytes' ? (sortDir > 0 ? 'ascending' : 'descending') : 'none'} class={`${thBase} w-[104px]`}>
                        <button
                          type="button"
                          onClick={() => toggleSort('size_bytes')}
                          class={`group inline-flex items-center transition-colors ${
                            sortKey === 'size_bytes' ? 'text-ink-200' : 'hover:text-ink-300'
                          }`}
                        >
                          大小
                          <SortArrow active={sortKey === 'size_bytes'} dir={sortDir} />
                        </button>
                      </th>
                      <th scope="col" class={`${thBase} w-[132px]`}>SHA256</th>
                      <th scope="col" class={`${thBase} w-[156px] pr-4 text-right`}>下载</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((row, index) => {
                      const cell = index === 0 ? 'px-3 py-2.5' : 'border-t border-ink-800/70 px-3 py-2.5'
                      return (
                        <tr key={`${row.name}|${row.architecture}`} class="transition-colors hover:bg-ink-850/60">
                          <td class={`${cell} pl-4`}>
                            <div class="text-[13px] font-medium text-ink-100">
                              <Highlight text={row.name} tokens={tokens} />
                            </div>
                          </td>
                          <td class={cell}>
                            <span
                              class={`inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[10.5px] ring-1 ring-inset ${
                                ARCH_STYLES[row.architecture] || 'bg-ink-800 text-ink-300 ring-ink-600/50'
                              }`}
                            >
                              {row.architecture}
                            </span>
                          </td>
                          <td class={cell}>
                            <span class="font-mono text-[11.5px] text-ink-300">{formatDate(row.build_date)}</span>
                          </td>
                          <td class={cell}>
                            <span class="font-mono text-[11.5px] text-ink-300">{formatBytes(row.size_bytes)}</span>
                          </td>
                          <td class={cell}>
                            <CopyButton
                              variant="hash"
                              value={row.sha256}
                              label={`${row.sha256.slice(0, 8)}…`}
                            />
                          </td>
                          <td class={`${cell} pr-4`}>
                            <div class="flex items-center justify-end gap-1.5">
                              <a
                                href={row.download_url}
                                target="_blank"
                                rel="noreferrer"
                                class="inline-flex h-7 items-center gap-1 rounded-md border border-ink-700 bg-ink-850 px-2 text-[11.5px] font-medium text-ink-200 transition-colors hover:border-mint-500/50 hover:bg-ink-800 hover:text-white"
                              >
                                <DownloadIcon size={12} />
                                下载
                              </a>
                              <CopyButton variant="mini" value={row.download_url} label="复制下载链接" />
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <p class="mt-3.5 text-[11px] leading-relaxed text-ink-500">
              表格展示当前所选镜像源的清单，构建日期、体积与 SHA256 会随源不同；点击表头可排序，按{' '}
              <kbd class="rounded border border-ink-700 bg-ink-850 px-1 font-mono text-[10px] text-ink-400">
                /
              </kbd>{' '}
              聚焦搜索。
            </p>
          </>
        )}
      </div>
    </div>
  )
}
