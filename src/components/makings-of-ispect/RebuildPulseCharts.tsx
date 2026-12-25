'use client'

import { motion, useReducedMotion } from 'framer-motion'

import {
  DAILY_SWITCHOVER_PACE,
  MONTHLY_REBUILD_PACE,
} from './makings-of-ispect-data'

const VB_W = 280
const VB_H = 68

export function RebuildPulseCharts() {
  const prefersReducedMotion = useReducedMotion()
  const maxMonthly = Math.max(...MONTHLY_REBUILD_PACE.map((d) => d.updates))
  const maxDaily = Math.max(...DAILY_SWITCHOVER_PACE.map((d) => d.web + d.ipad))

  const monthGap = 6
  const monthBarW =
    (VB_W - monthGap * (MONTHLY_REBUILD_PACE.length - 1)) /
    MONTHLY_REBUILD_PACE.length

  const dayGap = 4
  const dayBarW =
    (VB_W - dayGap * (DAILY_SWITCHOVER_PACE.length - 1)) /
    DAILY_SWITCHOVER_PACE.length

  return (
    <figure className="not-prose my-10 grid gap-8 border-y border-white/[0.08] py-7 sm:grid-cols-2 sm:gap-10">
      {/* Left: 9-month pace */}
      <div className="min-w-0">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[12px] font-medium text-zinc-400">
            2026 rebuild pace (Apr–Dec)
          </p>
          <span className="font-mono text-[13px] font-medium text-white tabular-nums">
            3,662 updates
          </span>
        </div>

        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          className="mt-4 h-16 w-full overflow-visible"
          role="img"
          aria-label="Monthly rebuild updates from April to December 2026 totaling 3,662 updates"
        >
          <line
            x1={0}
            y1={VB_H - 1}
            x2={VB_W}
            y2={VB_H - 1}
            stroke="rgba(255,255,255,0.08)"
            strokeWidth={1}
          />
          {MONTHLY_REBUILD_PACE.map((item, i) => {
            const h = Math.max(4, (item.updates / maxMonthly) * (VB_H - 8))
            const x = i * (monthBarW + monthGap)
            const y = VB_H - 1 - h
            const isFinal = i === MONTHLY_REBUILD_PACE.length - 1
            const fill = isFinal
              ? '#34d399'
              : item.phase === 'cutover'
                ? 'rgba(255,255,255,0.75)'
                : 'rgba(255,255,255,0.3)'
            return (
              <motion.rect
                key={item.month}
                x={x}
                y={y}
                width={monthBarW}
                height={h}
                rx={2}
                fill={fill}
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true, amount: 'some' }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0.2 }
                    : { duration: 0.35, delay: i * 0.03 }
                }
              />
            )
          })}
        </svg>

        <div className="mt-2 flex justify-between font-mono text-[12px] text-zinc-500 tabular-nums">
          <span>Apr · 42</span>
          <span>Jun · 826</span>
          <span className="text-emerald-400">Dec · 630</span>
        </div>
      </div>

      {/* Right: 13-day switchover */}
      <div className="min-w-0">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[12px] font-medium text-zinc-400">
            13-day switchover (Dec 13–25)
          </p>
          <span className="flex items-center gap-3 font-mono text-[12px] text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="size-2 rounded-[2px] bg-white/80"
                aria-hidden="true"
              />
              Web
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="size-2 rounded-[2px] bg-emerald-400"
                aria-hidden="true"
              />
              iPad
            </span>
          </span>
        </div>

        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          className="mt-4 h-16 w-full overflow-visible"
          role="img"
          aria-label="Daily updates across the 13-day December switchover for web portal and iPad app, peaking at 68 on December 20"
        >
          <line
            x1={0}
            y1={VB_H - 1}
            x2={VB_W}
            y2={VB_H - 1}
            stroke="rgba(255,255,255,0.08)"
            strokeWidth={1}
          />
          {DAILY_SWITCHOVER_PACE.map((item, i) => {
            const x = i * (dayBarW + dayGap)
            const webH =
              item.web > 0 ? Math.max(2, (item.web / maxDaily) * (VB_H - 8)) : 0
            const ipadH =
              item.ipad > 0
                ? Math.max(2, (item.ipad / maxDaily) * (VB_H - 8))
                : 0
            const webY = VB_H - 1 - webH
            const ipadY = webY - (ipadH > 0 ? ipadH + 1 : 0)
            return (
              <motion.g
                key={item.day}
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true, amount: 'some' }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0.2 }
                    : { duration: 0.35, delay: i * 0.025 }
                }
              >
                {webH > 0 ? (
                  <rect
                    x={x}
                    y={webY}
                    width={dayBarW}
                    height={webH}
                    rx={1.5}
                    fill="rgba(255,255,255,0.78)"
                  />
                ) : null}
                {ipadH > 0 ? (
                  <rect
                    x={x}
                    y={ipadY}
                    width={dayBarW}
                    height={ipadH}
                    rx={1.5}
                    fill="#34d399"
                  />
                ) : null}
              </motion.g>
            )
          })}
        </svg>

        <div className="mt-2 flex justify-between font-mono text-[12px] text-zinc-500 tabular-nums">
          <span>Dec 13</span>
          <span className="text-zinc-300">Peak Dec 20 · 68</span>
          <span>Dec 25</span>
        </div>
      </div>
    </figure>
  )
}
