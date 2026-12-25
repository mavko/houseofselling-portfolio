'use client'

import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

import { STRUCTURED_COVERAGE, YEARLY_DEFECTS } from './makings-of-ispect-data'

const VB_W = 620
const VB_H = 128
const PAD_TOP = 12
const PAD_BOTTOM = 8

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`
  return String(n)
}

export function DefectsMoatSparkChart() {
  const prefersReducedMotion = useReducedMotion()
  const [activeIndex, setActiveIndex] = useState<number | null>(null)

  const maxCum = YEARLY_DEFECTS[YEARLY_DEFECTS.length - 1]?.cumulative ?? 1
  const points = YEARLY_DEFECTS.map((d, i) => {
    const x = (i / (YEARLY_DEFECTS.length - 1)) * (VB_W - 12) + 6
    const y =
      VB_H -
      PAD_BOTTOM -
      (d.cumulative / maxCum) * (VB_H - PAD_TOP - PAD_BOTTOM)
    return { ...d, x, y }
  })

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ')
  const last = points[points.length - 1]!
  const first = points[0]!
  const areaPath = `${linePath} L ${last.x.toFixed(1)} ${VB_H - PAD_BOTTOM} L ${first.x.toFixed(1)} ${VB_H - PAD_BOTTOM} Z`

  const focused = activeIndex !== null ? points[activeIndex] : null

  return (
    <figure className="not-prose my-10 space-y-8 border-y border-white/[0.08] py-7">
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-[12px] font-medium text-zinc-400">
              Cumulative building defects captured (2014-2026)
            </p>
            <p className="mt-0.5 text-[12px] text-zinc-500">
              {focused
                ? `${focused.year}: ${focused.annual.toLocaleString('en-US')} added across ${focused.projects} projects`
                : 'Peak year: 216,434 in 2019 · Projects created: 96 in 2025, 219 in 2026 (+128%)'}
            </p>
          </div>
          <p className="font-mono text-lg font-semibold text-white tabular-nums">
            {focused ? formatCompact(focused.cumulative) : '1,242,463'}
          </p>
        </div>

        <div className="relative mt-5">
          <svg
            viewBox={`0 0 ${VB_W} ${VB_H}`}
            className="h-32 w-full overflow-visible"
            role="img"
            aria-label="Area sparkline showing cumulative iSpect defects growing from 61,470 in 2014 to 1,242,463 in 2026"
            onMouseLeave={() => setActiveIndex(null)}
          >
            <defs>
              <linearGradient
                id="ispect-defects-fill"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor="#34d399" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Baseline hairline */}
            <line
              x1={6}
              y1={VB_H - PAD_BOTTOM}
              x2={VB_W - 6}
              y2={VB_H - PAD_BOTTOM}
              stroke="rgba(255,255,255,0.08)"
              strokeWidth={1}
            />

            <path d={areaPath} fill="url(#ispect-defects-fill)" />

            <motion.path
              d={linePath}
              fill="none"
              stroke="#34d399"
              strokeWidth={1.75}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={
                prefersReducedMotion ? { opacity: 0 } : { pathLength: 0 }
              }
              whileInView={
                prefersReducedMotion ? { opacity: 1 } : { pathLength: 1 }
              }
              viewport={{ once: true, amount: 'some' }}
              transition={
                prefersReducedMotion
                  ? { duration: 0.2 }
                  : { duration: 0.75, ease: [0.22, 1, 0.36, 1] }
              }
            />

            {/* Live endpoint dot */}
            <circle cx={last.x} cy={last.y} r={3.5} fill="#34d399" />

            {/* Focused hairline & marker */}
            {focused ? (
              <g pointerEvents="none">
                <line
                  x1={focused.x}
                  y1={PAD_TOP}
                  x2={focused.x}
                  y2={VB_H - PAD_BOTTOM}
                  stroke="rgba(255,255,255,0.22)"
                  strokeDasharray="2 3"
                  strokeWidth={1}
                />
                <circle
                  cx={focused.x}
                  cy={focused.y}
                  r={4.5}
                  fill="#000000"
                  stroke="#34d399"
                  strokeWidth={2}
                />
              </g>
            ) : null}

            {/* Interactive hit columns */}
            {points.map((p, idx) => {
              const colW = VB_W / points.length
              return (
                <rect
                  key={p.year}
                  x={p.x - colW / 2}
                  y={0}
                  width={colW}
                  height={VB_H}
                  fill="transparent"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() =>
                    setActiveIndex((prev) => (prev === idx ? null : idx))
                  }
                />
              )
            })}
          </svg>

          <div className="mt-2 flex justify-between font-mono text-[12px] text-zinc-500 tabular-nums">
            <span>2014 · 61k</span>
            <span>2019 · 888k</span>
            <span className="text-emerald-400">2026 · 1.24M</span>
          </div>
        </div>
      </div>

      {/* Structured field coverage bars */}
      <div className="space-y-3.5 border-t border-white/[0.06] pt-6">
        <p className="text-[12px] font-medium text-zinc-400">
          What is structured across those 1.24 million defects
        </p>
        <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-x-8">
          {STRUCTURED_COVERAGE.map((row, idx) => (
            <div key={row.label} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2 text-[13px]">
                <span className="font-medium text-zinc-200">{row.label}</span>
                <span className="font-mono text-[12px] text-zinc-300 tabular-nums">
                  {row.pct}%
                </span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <motion.div
                  className={
                    idx < 2
                      ? 'h-full rounded-full bg-emerald-400/90'
                      : 'h-full rounded-full bg-zinc-300/80'
                  }
                  initial={
                    prefersReducedMotion
                      ? { width: `${row.pct}%`, opacity: 0 }
                      : { width: 0 }
                  }
                  whileInView={{ width: `${row.pct}%`, opacity: 1 }}
                  viewport={{ once: true, amount: 'some' }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0.2 }
                      : {
                          type: 'spring',
                          bounce: 0,
                          duration: 0.55,
                          delay: idx * 0.05,
                        }
                  }
                />
              </div>
              <p className="text-[12px] text-zinc-500">{row.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </figure>
  )
}
