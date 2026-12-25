import { ImageResponse } from 'next/og'

import {
  HEADLINE_METRICS,
  SPEED_BENCHMARKS,
  STRUCTURED_COVERAGE,
  YEARLY_DEFECTS,
} from '@/components/makings-of-ispect/makings-of-ispect-data'

export const alt =
  'The makings of iSpect: Building iSpect AI on 1.24 million Swedish construction defects'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

const WIDTH = size.width
const HEIGHT = size.height
const CHART_LEFT = 72
const CHART_RIGHT = 72
const CHART_TOP = 348
const CHART_BOTTOM = 552
const CHART_WIDTH = WIDTH - CHART_LEFT - CHART_RIGHT
const CHART_HEIGHT = CHART_BOTTOM - CHART_TOP

const TOTAL_DEFECTS = YEARLY_DEFECTS[YEARLY_DEFECTS.length - 1]?.cumulative ?? 0
const PROJECT_COUNT =
  HEADLINE_METRICS[0]?.detail.match(/([\d,]+) projects/)?.[1] ?? '4,903'
const PHOTO_DEFECTS =
  STRUCTURED_COVERAGE.find(
    (row) => row.label === 'Photo paired with label',
  )?.detail.match(/^([\d,]+)/)?.[1] ?? '63,771'
const QUERY_SPEED = `${SPEED_BENCHMARKS[0]?.multiplier.replace(' faster', '') ?? '53x'} to ${SPEED_BENCHMARKS[1]?.multiplier.replace(' faster', '') ?? '1,105x'}`

const DATA_STRIP = [
  {
    value: TOTAL_DEFECTS.toLocaleString('en-US'),
    label: 'defects',
  },
  {
    value: PROJECT_COUNT,
    label: 'projects',
  },
  {
    value: PHOTO_DEFECTS,
    label: 'with photos',
  },
  {
    value: QUERY_SPEED,
    label: 'faster queries',
  },
] as const

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`
  return String(n)
}

function buildChartPaths() {
  const maxCum = YEARLY_DEFECTS[YEARLY_DEFECTS.length - 1]?.cumulative ?? 1
  const lastIndex = Math.max(YEARLY_DEFECTS.length - 1, 1)
  const points = YEARLY_DEFECTS.map((point, index) => {
    const x = CHART_LEFT + (index / lastIndex) * CHART_WIDTH
    const y = CHART_BOTTOM - (point.cumulative / maxCum) * (CHART_HEIGHT - 10)
    return { ...point, x, y }
  })

  const linePath = points
    .map(
      (point, index) =>
        `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)},${point.y.toFixed(1)}`,
    )
    .join(' ')
  const first = points[0]
  const last = points[points.length - 1]
  const areaPath =
    first && last
      ? `${linePath} L${last.x.toFixed(1)},${CHART_BOTTOM} L${first.x.toFixed(1)},${CHART_BOTTOM} Z`
      : ''

  return { points, linePath, areaPath, last }
}

function buildStars(count: number) {
  let state = 0x20261225
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const stars: { cx: number; cy: number; r: number; o: number }[] = []
  for (let i = 0; i < count; i += 1) {
    stars.push({
      cx: Math.round(next() * WIDTH),
      cy: Math.round(CHART_TOP - 24 + next() * (HEIGHT - CHART_TOP + 8)),
      r: next() < 0.16 ? 1.6 : 0.8 + next() * 0.6,
      o: 0.18 + next() * 0.42,
    })
  }
  return stars
}

export default function OpenGraphImage() {
  const { points, linePath, areaPath, last } = buildChartPaths()
  const stars = buildStars(48)
  const peak = YEARLY_DEFECTS.find((point) => point.year === 2019)
  const start = YEARLY_DEFECTS[0]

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
      <svg
        width={WIDTH}
        height={HEIGHT}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        style={{ position: 'absolute', inset: 0 }}
      >
        <defs>
          <linearGradient id="ispect-og-fill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#34d399" stopOpacity="0.34" />
            <stop offset="70%" stopColor="#34d399" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="ispect-og-fade" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#050508" stopOpacity="0.92" />
            <stop offset="55%" stopColor="#050508" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#050508" stopOpacity="0" />
          </linearGradient>
        </defs>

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

        <line
          x1={CHART_LEFT}
          y1={CHART_BOTTOM}
          x2={WIDTH - CHART_RIGHT}
          y2={CHART_BOTTOM}
          stroke="rgba(255,255,255,0.10)"
          strokeWidth="1"
        />

        {areaPath ? <path d={areaPath} fill="url(#ispect-og-fill)" /> : null}

        {linePath ? (
          <path
            d={linePath}
            fill="none"
            stroke="#34d399"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}

        {points.map((point) => (
          <circle
            key={point.year}
            cx={point.x}
            cy={point.y}
            r={point.year === 2026 ? 0 : 2.2}
            fill="#34d399"
            fillOpacity={0.55}
          />
        ))}

        {last ? (
          <g>
            <circle
              cx={last.x}
              cy={last.y}
              r={9}
              fill="#34d399"
              fillOpacity={0.16}
            />
            <circle cx={last.x} cy={last.y} r={4.2} fill="#34d399" />
          </g>
        ) : null}

        <rect
          x={0}
          y={CHART_TOP - 36}
          width={WIDTH}
          height={72}
          fill="url(#ispect-og-fade)"
        />
      </svg>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          padding: '52px 72px 0 72px',
          position: 'relative',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              fontSize: 20,
              letterSpacing: '0.01em',
              color: '#a1a1aa',
            }}
          >
            <div
              style={{
                width: 8,
                height: 8,
                borderRadius: 999,
                backgroundColor: '#34d399',
                marginRight: 12,
              }}
            />
            <span>The makings of iSpect · Dec 2026</span>
          </div>
          <div
            style={{
              display: 'flex',
              fontSize: 18,
              letterSpacing: '0.04em',
              color: '#71717a',
              fontFamily: 'monospace',
            }}
          >
            sebastianselling.com
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            marginTop: 28,
            maxWidth: 980,
            fontSize: 52,
            lineHeight: 1.12,
            letterSpacing: '-0.035em',
            fontWeight: 500,
            color: '#ffffff',
          }}
        >
          Building iSpect AI on 1.24 million Swedish construction defects
        </div>

        <div
          style={{
            display: 'flex',
            marginTop: 36,
            paddingTop: 22,
            borderTop: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          {DATA_STRIP.map((item, index) => (
            <div
              key={item.label}
              style={{
                display: 'flex',
                flexDirection: 'column',
                marginRight: index === DATA_STRIP.length - 1 ? 0 : 48,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  fontSize: 26,
                  fontWeight: 600,
                  letterSpacing: '-0.03em',
                  color:
                    index === DATA_STRIP.length - 1 ? '#34d399' : '#ffffff',
                  fontFamily: 'monospace',
                }}
              >
                {item.value}
              </div>
              <div
                style={{
                  display: 'flex',
                  marginTop: 6,
                  fontSize: 16,
                  color: '#a1a1aa',
                }}
              >
                {item.label}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div
        style={{
          position: 'absolute',
          left: 72,
          right: 72,
          bottom: 28,
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 14,
          letterSpacing: '0.12em',
          color: 'rgba(161, 161, 170, 0.78)',
          fontFamily: 'monospace',
        }}
      >
        <span>
          {start ? `${start.year}  ${formatCompact(start.cumulative)}` : '2014'}
        </span>
        <span>
          {peak ? `${peak.year}  ${formatCompact(peak.cumulative)}` : '2019'}
        </span>
        <span style={{ color: '#34d399' }}>
          {last ? `${last.year}  ${formatCompact(last.cumulative)}` : '2026'}
        </span>
      </div>
    </div>,
    { ...size },
  )
}
