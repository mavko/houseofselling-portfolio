'use client'

import { LineChartLoading } from '@/components/charts/line-chart-loading'
import type {
  GithubActivityDay,
  GithubActivityResponse,
  GithubProjectSeries,
} from '@/lib/github-activity'
import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import {
  type GalaxyRendererHandle,
  mountGalaxyRenderer,
} from './galaxy-renderer'
import {
  buildStreamgraphModel,
  type HoverSample,
  sampleStreamAtPointer,
} from './galaxy-streamgraph'

const CHART_HEIGHT = 360
const CHART_MARGIN = { top: 28, right: 0, bottom: 12, left: 0 }

const EMPTY_DAYS: GithubActivityDay[] = []
const EMPTY_PROJECTS: GithubProjectSeries[] = []
const EMPTY_TOTALS = {
  contributions: 0,
  commits: 0,
  prsOpened: 0,
  prsMerged: 0,
}

interface SkyStar {
  left: string
  top: string
  size: number
  opacity: number
  duration: number
  delay: number
  glow: boolean
}

function buildSkyStars(count: number): SkyStar[] {
  let state = 0x20261210
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const stars: SkyStar[] = []
  for (let i = 0; i < count; i += 1) {
    const glow = next() < 0.16
    stars.push({
      left: `${(1 + next() * 98).toFixed(2)}%`,
      top: `${(1 + next() * 96).toFixed(2)}%`,
      size: glow ? 2.4 + next() * 1.1 : 1.1 + next() * 1.3,
      opacity: glow ? 0.78 + next() * 0.2 : 0.45 + next() * 0.35,
      duration: 3.1 + next() * 3.2,
      delay: -(next() * 5),
      glow,
    })
  }
  return stars
}

const STARS = buildSkyStars(96)

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasCounts(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.contributions === 'number' &&
    typeof value.commits === 'number' &&
    typeof value.prsOpened === 'number' &&
    typeof value.prsMerged === 'number'
  )
}

function isGithubActivityResponse(
  value: unknown,
): value is GithubActivityResponse {
  if (!isRecord(value) || typeof value.generatedAt !== 'string') {
    return false
  }
  if (value.source !== 'graphql' && value.source !== 'public-events') {
    return false
  }
  if (!Array.isArray(value.days) || !hasCounts(value.totals)) {
    return false
  }
  return value.days.every(
    (day: unknown) =>
      isRecord(day) && typeof day.date === 'string' && hasCounts(day),
  )
}

// Realistic 12-month shipping cadence used only in `NODE_ENV === 'development'`
// so local previews match production volume without a live GitHub token.
const PREVIEW_SERIES: readonly [number, number, number][] = [
  [185, 24, 21],
  [240, 32, 29],
  [310, 44, 39],
  [160, 19, 18],
  [290, 38, 35],
  [420, 56, 51],
  [210, 26, 24],
  [380, 49, 46],
  [465, 62, 58],
  [340, 45, 42],
  [275, 36, 33],
  [395, 52, 48],
]

function buildPreviewActivity(): GithubActivityResponse {
  const now = new Date()
  const currentYear = now.getUTCFullYear()
  const currentMonth = now.getUTCMonth()
  const days: GithubActivityDay[] = PREVIEW_SERIES.map(
    ([contributions, prsOpened, prsMerged], index) => {
      const monthDate = new Date(
        Date.UTC(
          currentYear,
          currentMonth - (PREVIEW_SERIES.length - 1 - index),
          1,
        ),
      )
      return {
        date: monthDate.toISOString().slice(0, 7),
        contributions,
        // Preview only: commits are a subset of contributions.
        commits: Math.round(contributions * 0.8),
        prsOpened,
        prsMerged,
      }
    },
  )
  const previewProjects: GithubProjectSeries[] = [
    {
      id: 'ispect',
      name: 'ispect',
      isPrivate: true,
      totalCommits: 0,
      dailyCommits: [],
    },
    {
      id: 'icontrol',
      name: 'icontrol',
      isPrivate: true,
      totalCommits: 0,
      dailyCommits: [],
    },
    {
      id: 'besiktningsman',
      name: 'besiktningsman',
      isPrivate: true,
      totalCommits: 0,
      dailyCommits: [],
    },
  ]
  for (let i = 0; i < days.length; i += 1) {
    const c = days[i]?.commits ?? 0
    const waveA = 0.45 + 0.14 * Math.sin(i * 0.35)
    const waveB = 0.3 + 0.1 * Math.cos(i * 0.28 + 1.1)
    const d0 = Math.round(c * waveA)
    const d1 = Math.round(c * waveB)
    const d2 = Math.max(0, c - d0 - d1)
    const counts = [d0, d1, d2]
    previewProjects.forEach((proj, idx) => {
      const val = counts[idx] ?? 0
      proj.dailyCommits.push(val)
      proj.totalCommits += val
    })
  }

  return {
    generatedAt: now.toISOString(),
    source: 'graphql',
    days,
    totals: days.reduce(
      (acc, day) => ({
        contributions: acc.contributions + day.contributions,
        commits: acc.commits + day.commits,
        prsOpened: acc.prsOpened + day.prsOpened,
        prsMerged: acc.prsMerged + day.prsMerged,
      }),
      { ...EMPTY_TOTALS },
    ),
    projects: previewProjects,
  }
}

const SHORT_MONTH = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  timeZone: 'UTC',
})

const FULL_MONTH = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

const SHORT_DATE = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})

const FULL_DATE = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

function formatShortDate(isoDate: string): string {
  if (isoDate.length === 7) {
    return SHORT_MONTH.format(new Date(`${isoDate}-01T12:00:00Z`)).toUpperCase()
  }
  return SHORT_DATE.format(new Date(`${isoDate}T12:00:00Z`)).toUpperCase()
}

function formatFullDate(isoDate: string): string {
  if (isoDate.length === 7) {
    return FULL_MONTH.format(new Date(`${isoDate}-01T12:00:00Z`)).toUpperCase()
  }
  return FULL_DATE.format(new Date(`${isoDate}T12:00:00Z`)).toUpperCase()
}

export function GithubActivityChart({ bare = false }: { bare?: boolean } = {}) {
  const [data, setData] = useState<GithubActivityResponse | null>(null)
  const [lockedSeries, setLockedSeries] = useState<number | null>(null)
  const [legendHoverSeries, setLegendHoverSeries] = useState<number | null>(
    null,
  )
  const [hover, setHover] = useState<HoverSample | null>(null)

  const stageRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const rendererRef = useRef<GalaxyRendererHandle | null>(null)
  const activeSeriesRef = useRef<number>(-1)

  // Smoothly damped overlay DOM refs (zero React re-renders during pointer glide).
  const hairlineRef = useRef<HTMLDivElement | null>(null)
  const anchorDotRef = useRef<HTMLDivElement | null>(null)
  const tooltipRef = useRef<HTMLDivElement | null>(null)
  const hoverTargetRef = useRef<{
    active: boolean
    xPx: number
    yPx: number
    stageW: number
  }>({ active: false, xPx: 0, yPx: 0, stageW: 1 })
  const hoverCurrentRef = useRef<{
    xPx: number
    yPx: number
    initialized: boolean
  }>({
    xPx: 0,
    yPx: 0,
    initialized: false,
  })

  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      const id = window.requestAnimationFrame(() => {
        setData(buildPreviewActivity())
      })
      return () => {
        window.cancelAnimationFrame(id)
      }
    }

    const controller = new AbortController()
    const load = async () => {
      try {
        const response = await fetch('/api/github-activity', {
          signal: controller.signal,
        })
        if (!response.ok) {
          return
        }
        const json: unknown = await response.json()
        if (isGithubActivityResponse(json)) {
          setData(json)
        }
      } catch {
        // aborted or offline: keep the last data
      }
    }
    void load()

    const interval = window.setInterval(() => {
      if (!document.hidden) {
        void load()
      }
    }, 60_000)
    const onVisibility = () => {
      if (!document.hidden) {
        void load()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      controller.abort()
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  const days = data?.days ?? EMPTY_DAYS
  const projects = data?.projects ?? EMPTY_PROJECTS
  const totals = data?.totals ?? EMPTY_TOTALS

  const model = useMemo(
    () => (days.length > 0 ? buildStreamgraphModel(days, projects) : null),
    [days, projects],
  )
  const strands = model?.strands ?? []

  const axisTicks = useMemo(() => {
    if (days.length === 0) return []
    const count = days.length <= 12 ? days.length : 7
    const ticks: { label: string; xPct: number }[] = []
    for (let i = 0; i < count; i += 1) {
      const idx =
        count === 1
          ? 0
          : Math.min(
              days.length - 1,
              Math.round((i / (count - 1)) * (days.length - 1)),
            )
      const day = days[idx]
      if (day) {
        ticks.push({
          label: formatShortDate(day.date),
          xPct: count === 1 ? 50 : 2.5 + (i / (count - 1)) * 95,
        })
      }
    }
    return ticks
  }, [days])

  const activeSeries =
    legendHoverSeries ?? lockedSeries ?? hover?.seriesIndex ?? -1

  useEffect(() => {
    activeSeriesRef.current = activeSeries
    rendererRef.current?.setActiveSeries(activeSeries)
  }, [activeSeries])

  // Smooth exponential follow for the scrub hairline, spine anchor dot, and tooltip.
  useEffect(() => {
    let rafId = 0
    let last = performance.now()

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) * 0.001))
      last = now
      const target = hoverTargetRef.current
      const cur = hoverCurrentRef.current

      if (target.active) {
        if (!cur.initialized) {
          cur.xPx = target.xPx
          cur.yPx = target.yPx
          cur.initialized = true
        } else {
          const factor = 1 - Math.exp(-dt * 24)
          cur.xPx += (target.xPx - cur.xPx) * factor
          cur.yPx += (target.yPx - cur.yPx) * factor
        }

        if (hairlineRef.current) {
          hairlineRef.current.style.transform = `translate3d(${cur.xPx}px, 0, 0)`
        }
        if (anchorDotRef.current) {
          anchorDotRef.current.style.transform = `translate3d(${cur.xPx}px, ${cur.yPx}px, 0)`
        }
        if (tooltipRef.current) {
          const cardW = 244
          const pad = 16
          const flipLeft = cur.xPx > target.stageW * 0.58
          const tx = flipLeft
            ? Math.max(12, cur.xPx - cardW - pad)
            : Math.min(target.stageW - cardW - 12, cur.xPx + pad)
          const ty = Math.min(CHART_HEIGHT - 168, Math.max(12, cur.yPx - 58))
          tooltipRef.current.style.transform = `translate3d(${tx}px, ${ty}px, 0)`
        }
      }

      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => {
      window.cancelAnimationFrame(rafId)
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const stage = stageRef.current
    if (!canvas || !stage || !model) {
      return
    }

    let cancelled = false
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches

    const syncSize = () => {
      const rect = stage.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.max(1, rect.width)
      const h = Math.max(1, rect.height)
      if (rendererRef.current) {
        rendererRef.current.resize(w, h, dpr)
      } else {
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
      }
    }

    syncSize()

    void mountGalaxyRenderer(canvas, model, reducedMotion).then((handle) => {
      if (cancelled) {
        handle.destroy()
        return
      }
      rendererRef.current = handle
      syncSize()
      handle.setActiveSeries(activeSeriesRef.current)
    })

    const ro = new ResizeObserver(syncSize)
    ro.observe(stage)

    return () => {
      cancelled = true
      ro.disconnect()
      rendererRef.current?.destroy()
      rendererRef.current = null
    }
  }, [model])

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!model || !stageRef.current) return
    const rect = stageRef.current.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const xPx = Math.min(rect.width, Math.max(0, event.clientX - rect.left))
    const xNorm = xPx / rect.width
    const yNorm = (event.clientY - rect.top) / rect.height
    const sample = sampleStreamAtPointer(model, xNorm, yNorm, lockedSeries)
    if (!sample) return

    hoverTargetRef.current = {
      active: true,
      xPx,
      yPx: sample.anchorYNorm * rect.height,
      stageW: rect.width,
    }

    setHover((prev) =>
      prev &&
      prev.dayIndex === sample.dayIndex &&
      prev.seriesIndex === sample.seriesIndex
        ? prev
        : sample,
    )
  }

  const handlePointerLeave = () => {
    hoverTargetRef.current.active = false
    hoverCurrentRef.current.initialized = false
    setHover(null)
  }

  const activeStrand =
    activeSeries >= 0 ? (strands[activeSeries] ?? null) : null
  const hoveredStrand =
    hover !== null ? (strands[hover.seriesIndex] ?? null) : null

  const firstDay = days[0] ?? null
  const lastDay = days[days.length - 1] ?? null

  const starrySky = (
    <svg
      aria-hidden="true"
      className={
        bare
          ? 'pointer-events-none absolute inset-0 z-0 size-full'
          : 'pointer-events-none absolute inset-x-0 top-0 bottom-6 z-0 size-full [mask-image:linear-gradient(to_bottom,transparent_0%,black_12%,black_90%,transparent_100%)]'
      }
    >
      <defs>
        <filter id="star-glow" x="-150%" y="-150%" width="400%" height="400%">
          <feGaussianBlur stdDeviation="1.6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {STARS.map((star) => (
        <circle
          className="github-glimmer"
          cx={star.left}
          cy={star.top}
          fill="#ffffff"
          filter={'glow' in star && star.glow ? 'url(#star-glow)' : undefined}
          key={`${star.left}-${star.top}`}
          opacity={star.opacity}
          r={star.size * 0.55}
          style={
            {
              '--glimmer-opacity': star.opacity,
              animationDelay: `${star.delay}s`,
              animationDuration: `${star.duration}s`,
            } as CSSProperties
          }
        />
      ))}
    </svg>
  )

  const scene = (
    <div
      className={
        bare
          ? 'relative size-full overflow-hidden select-none'
          : 'relative left-1/2 w-screen -translate-x-1/2 overflow-hidden select-none'
      }
      ref={stageRef}
      style={{
        background:
          'radial-gradient(120% 75% at 50% 68%, rgba(12, 12, 18, 0.72) 0%, rgba(5, 5, 8, 0.35) 55%, rgba(0, 0, 0, 0) 100%)',
        height: CHART_HEIGHT,
      }}
    >
      {starrySky}

      {bare ? (
        model ? (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <canvas
              aria-hidden="true"
              className="absolute inset-0 size-full"
              ref={canvasRef}
            />
          </div>
        ) : null
      ) : (
        <>
          {/* Vercel-style top-corner first/last day badges when a strand is highlighted */}
          {activeStrand && firstDay && lastDay ? (
            <>
              <div
                className="pointer-events-none absolute top-3 left-3 z-20 hidden items-center gap-2 rounded px-2 py-0.5 font-mono text-[10px] tracking-wider uppercase transition-opacity duration-200 sm:flex"
                style={{
                  backgroundColor: `${activeStrand.color}20`,
                  border: `1px solid ${activeStrand.color}40`,
                  color: activeStrand.color,
                }}
              >
                <span className="opacity-75">First day</span>
                <span>·</span>
                <span>{formatShortDate(firstDay.date)}</span>
                <span className="font-semibold text-white tabular-nums">
                  {activeStrand.values[0] ?? 0}
                </span>
              </div>
              <div
                className="pointer-events-none absolute top-3 right-3 z-20 hidden items-center gap-2 rounded px-2 py-0.5 font-mono text-[10px] tracking-wider uppercase transition-opacity duration-200 sm:flex"
                style={{
                  backgroundColor: `${activeStrand.color}20`,
                  border: `1px solid ${activeStrand.color}40`,
                  color: activeStrand.color,
                }}
              >
                <span className="opacity-75">Last day</span>
                <span>·</span>
                <span>{formatShortDate(lastDay.date)}</span>
                <span className="font-semibold text-white tabular-nums">
                  {activeStrand.values[activeStrand.values.length - 1] ?? 0}
                </span>
              </div>
            </>
          ) : null}

          {data && model ? (
            <>
              {/* Layer 1: WebGPU (with WebGL2 / 2D fallback) liquid-sand streamgraph */}
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <canvas
                  aria-hidden="true"
                  className="absolute inset-0 size-full"
                  ref={canvasRef}
                />
              </div>

              {/* Layer 2: SVG date axis */}
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 size-full"
              >
                <g>
                  {axisTicks.map((tick) => (
                    <text
                      className="fill-zinc-500/90 font-mono text-[10px] tracking-wider uppercase"
                      key={tick.label}
                      textAnchor="middle"
                      x={`${tick.xPct}%`}
                      y={CHART_HEIGHT - 14}
                    >
                      {tick.label}
                    </text>
                  ))}
                </g>
              </svg>

              {/* Smoothly damped vertical scrub hairline & bottom axis anchor */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute top-0 left-0 z-20 transition-opacity duration-150 will-change-transform ${
                  hover ? 'opacity-100' : 'opacity-0'
                }`}
                ref={hairlineRef}
                style={{ height: CHART_HEIGHT - 28 }}
              >
                <div className="h-full w-px border-l border-dashed border-white/30" />
                <div className="absolute -bottom-1 -left-[2.5px] size-[6px] rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)]" />
              </div>

              {/* Smoothly damped glowing ring on the hovered ribbon spine */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute top-0 left-0 z-20 -mt-[5px] -ml-[5px] size-[10px] rounded-full border-[1.5px] border-white transition-opacity duration-150 will-change-transform ${
                  hover ? 'opacity-100' : 'opacity-0'
                }`}
                ref={anchorDotRef}
                style={{
                  backgroundColor: hoveredStrand?.color ?? '#ffffff',
                  boxShadow: hoveredStrand
                    ? `0 0 14px 2px ${hoveredStrand.color}`
                    : '0 0 12px rgba(255,255,255,0.8)',
                }}
              />

              {/* Layer 3: Inline uppercase monospace ribbon pills */}
              <div className="pointer-events-none absolute inset-0 z-10 hidden sm:block">
                {model.ribbons.map((ribbon) => {
                  const strand = strands[ribbon.seriesIndex]
                  if (!strand) return null
                  const isDimmed =
                    activeSeries >= 0 && activeSeries !== ribbon.seriesIndex
                  const hideForTooltip =
                    hover !== null && hover.seriesIndex === ribbon.seriesIndex
                  return (
                    <span
                      className={`absolute -translate-x-1/2 -translate-y-1/2 bg-[#0d0e11]/80 px-1 py-0 font-mono text-[10px] leading-[1.35] tracking-[0.06em] whitespace-nowrap uppercase transition-opacity duration-300 ${
                        hideForTooltip
                          ? 'opacity-0'
                          : isDimmed
                            ? 'text-zinc-500 opacity-20'
                            : 'text-zinc-200 opacity-95'
                      }`}
                      key={strand.id}
                      style={{
                        left: `${ribbon.labelX * 100}%`,
                        top: `${ribbon.labelY * 100}%`,
                      }}
                    >
                      {strand.label}
                    </span>
                  )
                })}
              </div>

              {/* Layer 4: Pointer hit-testing surface */}
              <div
                className="absolute inset-x-0 top-0 bottom-6 z-20 cursor-crosshair"
                onPointerLeave={handlePointerLeave}
                onPointerMove={handlePointerMove}
              />

              {/* Smoothly damped Vercel-style dark monospace tooltip card */}
              <div
                className={`pointer-events-none absolute top-0 left-0 z-30 w-[244px] rounded-lg border border-white/15 bg-black/92 px-3.5 py-3 font-mono text-[11px] shadow-[0_18px_48px_rgba(0,0,0,0.85)] backdrop-blur-md transition-opacity duration-150 will-change-transform ${
                  hover && hoveredStrand ? 'opacity-100' : 'opacity-0'
                }`}
                ref={tooltipRef}
              >
                {hover && hoveredStrand ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium tracking-wider text-white uppercase">
                        {hoveredStrand.label}
                      </span>
                      <span className="text-[10px] text-zinc-400">
                        {formatFullDate(hover.day.date)}
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
                      <span className="flex items-center gap-1.5 text-zinc-300 uppercase">
                        <span
                          className="inline-block size-2 rounded-[2px]"
                          style={{ backgroundColor: hoveredStrand.color }}
                        />
                        Commits
                      </span>
                      <span className="font-semibold text-white tabular-nums">
                        {hoveredStrand.values[hover.dayIndex] ?? 0}
                        <span className="ml-1.5 font-normal text-zinc-400">
                          (
                          {hoveredStrand.total > 0
                            ? (
                                ((hoveredStrand.values[hover.dayIndex] ?? 0) /
                                  hoveredStrand.total) *
                                100
                              ).toFixed(1)
                            : '0.0'}
                          %)
                        </span>
                      </span>
                    </div>

                    <div className="mt-2 space-y-1 border-t border-white/10 pt-2">
                      {strands.map((strand, idx) => {
                        if (idx === hover.seriesIndex) return null
                        return (
                          <div
                            className="flex items-center justify-between gap-2 text-[10px] text-zinc-400"
                            key={strand.id}
                          >
                            <span className="flex items-center gap-1.5 uppercase">
                              <span
                                className="inline-block size-1.5 rounded-[1px]"
                                style={{ backgroundColor: strand.color }}
                              />
                              {strand.label}
                            </span>
                            <span className="text-zinc-300 tabular-nums">
                              {strand.values[hover.dayIndex] ?? 0}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  </>
                ) : null}
              </div>
            </>
          ) : (
            <LineChartLoading
              aspectRatio=""
              className="h-full"
              gridShimmerStroke="rgba(255, 255, 255, 0.22)"
              gridStroke="rgba(255, 255, 255, 0.06)"
              label=""
              loadingStyle="sweep"
              margin={CHART_MARGIN}
              stroke="#ffffff"
            />
          )}
        </>
      )}
    </div>
  )

  const legend = data ? (
    <div className="mt-3 flex flex-wrap items-center justify-center gap-3 px-4">
      {strands.map((strand, idx) => {
        const isLocked = lockedSeries === idx
        const isDimmed =
          (lockedSeries !== null && !isLocked) ||
          (legendHoverSeries !== null && legendHoverSeries !== idx)
        return (
          <button
            aria-pressed={isLocked}
            data-cuelume-hover="tick"
            className={`flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[10px] tracking-wider uppercase transition-all duration-200 ${
              isLocked
                ? 'border-white/25 bg-white/10 text-white'
                : isDimmed
                  ? 'border-transparent text-zinc-500 opacity-45 hover:opacity-85'
                  : 'border-transparent text-zinc-300 opacity-100 hover:border-white/10 hover:bg-white/[0.04] hover:text-white'
            }`}
            key={strand.id}
            onClick={() =>
              setLockedSeries((prev) => (prev === idx ? null : idx))
            }
            onPointerEnter={() => setLegendHoverSeries(idx)}
            onPointerLeave={() => setLegendHoverSeries(null)}
            type="button"
          >
            <span
              className="inline-block size-2 rounded-[2px]"
              style={{ backgroundColor: strand.color }}
            />
            <span>{strand.label}</span>
            <span className="text-zinc-500 tabular-nums">{strand.total}</span>
          </button>
        )
      })}
    </div>
  ) : null

  if (!data || bare) {
    return scene
  }

  return (
    <div
      aria-label={`GitHub activity, last 12 months: ${totals.contributions} contributions, ${totals.prsOpened} pull requests opened, ${totals.prsMerged} merged.`}
      role="group"
    >
      {scene}
      {legend}
    </div>
  )
}
