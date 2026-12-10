import { ImageResponse } from 'next/og'

import {
  buildStreamgraphModel,
  type StreamgraphModel,
} from '@/components/github-activity/galaxy-streamgraph'
import {
  getGithubActivity,
  type GithubActivityDay,
  type GithubProjectSeries,
} from '@/lib/github-activity'

export const alt =
  'Sebastian Selling — designer and builder from the cold north'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

const FALLBACK_SERIES: readonly [number, number, number][] = [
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

function buildFallbackData(): {
  days: GithubActivityDay[]
  projects: GithubProjectSeries[]
} {
  const now = new Date()
  const y = now.getUTCFullYear()
  const m = now.getUTCMonth()
  const days: GithubActivityDay[] = FALLBACK_SERIES.map(
    ([contributions, prsOpened, prsMerged], i) => {
      const d = new Date(Date.UTC(y, m - (FALLBACK_SERIES.length - 1 - i), 1))
      return {
        date: d.toISOString().slice(0, 7),
        contributions,
        commits: Math.round(contributions * 0.8),
        prsOpened,
        prsMerged,
      }
    },
  )
  const projects: GithubProjectSeries[] = [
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
    const d0 = Math.round(c * (0.45 + 0.14 * Math.sin(i * 0.35)))
    const d1 = Math.round(c * (0.3 + 0.1 * Math.cos(i * 0.28 + 1.1)))
    const d2 = Math.max(0, c - d0 - d1)
    ;[d0, d1, d2].forEach((val, idx) => {
      const proj = projects[idx]
      if (proj) {
        proj.dailyCommits.push(val)
        proj.totalCommits += val
      }
    })
  }
  return { days, projects }
}

function buildRibbonPath(
  y0: Float32Array,
  y1: Float32Array,
  width: number,
  height: number,
  topOffset: number,
): string {
  const cols = y0.length
  const step = 4
  const topPts: string[] = []
  const botPts: string[] = []
  for (let c = 0; c < cols; c += step) {
    const x = ((c / (cols - 1)) * width).toFixed(1)
    const ty = (topOffset + (y0[c] ?? 0) * height).toFixed(1)
    const by = (topOffset + (y1[c] ?? 0) * height).toFixed(1)
    topPts.push(`${c === 0 ? 'M' : 'L'}${x},${ty}`)
    botPts.push(`L${x},${by}`)
  }
  const lastX = width.toFixed(1)
  const lastTop = (topOffset + (y0[cols - 1] ?? 0) * height).toFixed(1)
  const lastBot = (topOffset + (y1[cols - 1] ?? 0) * height).toFixed(1)
  topPts.push(`L${lastX},${lastTop}`)
  botPts.push(`L${lastX},${lastBot}`)
  botPts.reverse()
  return `${topPts.join(' ')} ${botPts.join(' ')} Z`
}

function buildFilamentPath(
  y0: Float32Array,
  y1: Float32Array,
  frac: number,
  width: number,
  height: number,
  topOffset: number,
): string {
  const cols = y0.length
  const step = 4
  const pts: string[] = []
  for (let c = 0; c < cols; c += step) {
    const x = ((c / (cols - 1)) * width).toFixed(1)
    const v0 = y0[c] ?? 0
    const v1 = y1[c] ?? 0
    const y = (topOffset + (v0 + (v1 - v0) * frac) * height).toFixed(1)
    pts.push(`${c === 0 ? 'M' : 'L'}${x},${y}`)
  }
  const lastV0 = y0[cols - 1] ?? 0
  const lastV1 = y1[cols - 1] ?? 0
  pts.push(
    `L${width.toFixed(1)},${(topOffset + (lastV0 + (lastV1 - lastV0) * frac) * height).toFixed(1)}`,
  )
  return pts.join(' ')
}

function buildStars(count: number, width: number, height: number) {
  let state = 0x20261210
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const stars: { cx: number; cy: number; r: number; o: number }[] = []
  for (let i = 0; i < count; i += 1) {
    stars.push({
      cx: Math.round(next() * width),
      cy: Math.round(210 + next() * (height - 250)),
      r: next() < 0.14 ? 1.8 : 0.9 + next() * 0.7,
      o: 0.25 + next() * 0.65,
    })
  }
  return stars
}

const MONTH_FORMAT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  timeZone: 'UTC',
})

export default async function OpenGraphImage() {
  let model: StreamgraphModel
  let monthLabels: string[]
  try {
    const activity = await getGithubActivity()
    const hasActivity = activity.days.some(
      (d) => d.commits > 0 || d.contributions > 0,
    )
    const source = hasActivity ? activity : buildFallbackData()
    model = buildStreamgraphModel(source.days, source.projects)
    monthLabels = source.days.map((d) =>
      MONTH_FORMAT.format(
        new Date(`${d.date.slice(0, 7)}-01T12:00:00Z`),
      ).toUpperCase(),
    )
  } catch {
    const fallback = buildFallbackData()
    model = buildStreamgraphModel(fallback.days, fallback.projects)
    monthLabels = fallback.days.map((d) =>
      MONTH_FORMAT.format(
        new Date(`${d.date.slice(0, 7)}-01T12:00:00Z`),
      ).toUpperCase(),
    )
  }

  const width = 1200
  const height = 630
  const streamTop = 235
  const streamHeight = 345
  const stars = buildStars(90, width, height)

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: '#050508',
        color: '#f2f2f2',
        position: 'relative',
        overflow: 'hidden',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      {/* Galaxy streamgraph SVG backdrop */}
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{ position: 'absolute', inset: 0 }}
      >
        <defs>
          {model.strands.map((strand, idx) => (
            <linearGradient
              key={strand.id}
              id={`og-grad-${idx}`}
              x1="0%"
              y1="0%"
              x2="0%"
              y2="100%"
            >
              <stop offset="0%" stopColor={strand.color} stopOpacity="0.62" />
              <stop offset="50%" stopColor={strand.color} stopOpacity="0.22" />
              <stop offset="100%" stopColor={strand.color} stopOpacity="0.58" />
            </linearGradient>
          ))}
        </defs>

        {/* Subtle starfield behind the galaxy stream */}
        {stars.map((star, idx) => (
          <circle
            key={idx}
            cx={star.cx}
            cy={star.cy}
            r={star.r}
            fill="#ffffff"
            fillOpacity={star.o}
          />
        ))}

        {/* Layered ribbons + luminous internal filaments */}
        {model.ribbons.map((ribbon, idx) => {
          const strand = model.strands[idx]
          if (!strand) return null
          const fillPath = buildRibbonPath(
            ribbon.y0,
            ribbon.y1,
            width,
            streamHeight,
            streamTop,
          )
          return (
            <g key={strand.id}>
              <path d={fillPath} fill={`url(#og-grad-${idx})`} />
              <path
                d={buildFilamentPath(
                  ribbon.y0,
                  ribbon.y1,
                  0.08,
                  width,
                  streamHeight,
                  streamTop,
                )}
                fill="none"
                stroke={strand.color}
                strokeWidth="1.6"
                strokeOpacity="0.9"
              />
              <path
                d={buildFilamentPath(
                  ribbon.y0,
                  ribbon.y1,
                  0.5,
                  width,
                  streamHeight,
                  streamTop,
                )}
                fill="none"
                stroke="#ffffff"
                strokeWidth="0.9"
                strokeOpacity="0.38"
              />
              <path
                d={buildFilamentPath(
                  ribbon.y0,
                  ribbon.y1,
                  0.92,
                  width,
                  streamHeight,
                  streamTop,
                )}
                fill="none"
                stroke={strand.color}
                strokeWidth="1.4"
                strokeOpacity="0.82"
              />
            </g>
          )
        })}
      </svg>

      {/* Top intro header */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          padding: '64px 72px 0 72px',
          position: 'relative',
        }}
      >
        <div
          style={{
            fontSize: 38,
            lineHeight: 1.2,
            letterSpacing: '-0.02em',
            color: '#a1a1aa',
            display: 'flex',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ color: '#ffffff', fontWeight: 500 }}>
            Sebastian Selling
          </span>
          <span>, designer and builder from the cold north</span>
        </div>
        <div
          style={{
            marginTop: 14,
            fontSize: 22,
            lineHeight: 1.5,
            color: '#a1a1aa',
          }}
        >
          Deep in the weeds of AI native workflows shipping across field
          services
        </div>
      </div>

      {/* Bottom month axis */}
      <div
        style={{
          position: 'absolute',
          left: 36,
          right: 36,
          bottom: 24,
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 12,
          letterSpacing: '0.12em',
          color: 'rgba(161, 161, 170, 0.7)',
          fontFamily: 'monospace',
        }}
      >
        {monthLabels.map((label, idx) => (
          <span key={`${label}-${idx}`}>{label}</span>
        ))}
      </div>
    </div>,
    { ...size },
  )
}
