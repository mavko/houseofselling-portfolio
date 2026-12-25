'use client'

import { motion, useReducedMotion } from 'framer-motion'

import { BEFORE_AFTER_ROWS, SPEED_BENCHMARKS } from './makings-of-ispect-data'

export function ArchitectureCollapseDiagram() {
  const prefersReducedMotion = useReducedMotion()

  return (
    <figure className="not-prose my-10 border-y border-white/[0.08] py-7">
      <div className="grid gap-6 sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:gap-5">
        {/* Before cluster */}
        <motion.div
          initial={
            prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -6 }
          }
          whileInView={
            prefersReducedMotion ? { opacity: 1 } : { opacity: 1, x: 0 }
          }
          viewport={{ once: true, amount: 'some' }}
          transition={
            prefersReducedMotion
              ? { duration: 0.2 }
              : { type: 'spring', bounce: 0, duration: 0.45 }
          }
          className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4"
        >
          <p className="font-mono text-[12px] text-zinc-500">
            Before · 11 servers, 4 systems
          </p>
          <ul className="mt-3 space-y-2 text-[13px] text-zinc-400">
            <li className="rounded-lg border border-white/[0.06] bg-black/50 px-3 py-2">
              2013 iPad codebase (1,050 legacy files)
            </li>
            <li className="rounded-lg border border-white/[0.06] bg-black/50 px-3 py-2">
              Custom sync servers + 5.68M isolated records
            </li>
            <li className="rounded-lg border border-white/[0.06] bg-black/50 px-3 py-2">
              162k-line backend + two separate web apps
            </li>
          </ul>
        </motion.div>

        {/* Connector arrow */}
        <div
          className="flex justify-center text-emerald-400/80"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 36 24"
            className="h-5 w-7 rotate-90 sm:rotate-0"
            fill="none"
          >
            <line
              x1="2"
              y1="12"
              x2="30"
              y2="12"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path
              d="M25 6.5 L31.5 12 L25 17.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* After cluster */}
        <motion.div
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 6 }}
          whileInView={
            prefersReducedMotion ? { opacity: 1 } : { opacity: 1, x: 0 }
          }
          viewport={{ once: true, amount: 'some' }}
          transition={
            prefersReducedMotion
              ? { duration: 0.2 }
              : { type: 'spring', bounce: 0, duration: 0.45, delay: 0.08 }
          }
          className="rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.03] p-4"
        >
          <p className="font-mono text-[12px] text-emerald-400">
            After · 1 Stockholm database, 2 apps
          </p>
          <ul className="mt-3 space-y-2 text-[13px] text-zinc-100">
            <li className="rounded-lg border border-emerald-400/20 bg-black/60 px-3 py-2">
              Stockholm database + storage (4.93M linked rows, 31.7 GB)
            </li>
            <li className="rounded-lg border border-white/[0.1] bg-black/60 px-3 py-2">
              Unified web portal + rebuilt offline-first iPad app (v3.0)
            </li>
          </ul>
        </motion.div>
      </div>
      <figcaption className="mt-4 text-[12px] text-zinc-500">
        Four legacy codebases and eleven self-managed hosts collapsed into one
        searchable source of truth in Sweden.
      </figcaption>
    </figure>
  )
}

export function BeforeAfterTable() {
  return (
    <figure
      className="not-prose my-10 w-full"
      aria-label="iSpect stack before and after"
    >
      <div className="grid grid-cols-1 gap-x-8 border-b border-white/[0.08] pb-2.5 sm:grid-cols-[140px_1fr_1fr]">
        <p className="hidden text-[12px] font-medium text-zinc-500 sm:block">
          Layer
        </p>
        <p className="hidden text-[12px] font-medium text-zinc-500 sm:block">
          Before
        </p>
        <p className="hidden text-[12px] font-medium text-zinc-300 sm:block">
          After
        </p>
        <p className="text-[12px] font-medium text-zinc-400 sm:hidden">
          Before and after
        </p>
      </div>
      <ul>
        {BEFORE_AFTER_ROWS.map((row, idx) => (
          <li
            key={row.area}
            className={
              idx < BEFORE_AFTER_ROWS.length - 1
                ? 'grid grid-cols-1 gap-y-1.5 border-b border-white/[0.06] py-4 sm:grid-cols-[140px_1fr_1fr] sm:gap-x-8'
                : 'grid grid-cols-1 gap-y-1.5 py-4 sm:grid-cols-[140px_1fr_1fr] sm:gap-x-8'
            }
          >
            <p className="text-[13px] font-medium text-zinc-400">{row.area}</p>
            <p className="text-[14px] leading-snug text-pretty text-zinc-500">
              {row.before}
            </p>
            <p className="text-[14px] leading-snug font-medium text-pretty text-[#ededed]">
              {row.after}
            </p>
          </li>
        ))}
      </ul>
    </figure>
  )
}

export function SpeedComparisonBars() {
  const prefersReducedMotion = useReducedMotion()

  return (
    <figure
      className="not-prose my-10 space-y-5 border-y border-white/[0.08] py-7"
      aria-label="Real-world speed improvements on Swedish construction projects"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[12px] font-medium text-zinc-400">
          Verified speed on production Swedish projects
        </p>
        <p className="font-mono text-[12px] text-zinc-500 tabular-nums">
          1,575/1,575 load tests · 0 security leaks
        </p>
      </div>

      <div className="space-y-5">
        {SPEED_BENCHMARKS.map((item, idx) => (
          <div key={item.label} className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-[14px] font-medium text-zinc-100">
                  {item.label}
                </span>
                <span className="text-[12px] text-zinc-500">
                  {item.context}
                </span>
              </div>
              <span className="font-mono text-[12px] font-medium text-emerald-400 tabular-nums">
                {item.beforeLabel} → {item.afterLabel} · {item.multiplier}
              </span>
            </div>

            <div className="space-y-1.5">
              {/* Before bar (100% baseline) */}
              <div className="h-1.5 w-full rounded-full bg-white/[0.12]" />
              {/* After bar (proportional) */}
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.04]">
                <motion.div
                  className="h-full rounded-full bg-emerald-400"
                  style={{ minWidth: 6 }}
                  initial={
                    prefersReducedMotion
                      ? { width: `${item.afterBarPct}%`, opacity: 0 }
                      : { width: '100%' }
                  }
                  whileInView={{ width: `${item.afterBarPct}%`, opacity: 1 }}
                  viewport={{ once: true, amount: 'some' }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0.2 }
                      : {
                          type: 'spring',
                          bounce: 0,
                          duration: 0.65,
                          delay: idx * 0.08,
                        }
                  }
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </figure>
  )
}
