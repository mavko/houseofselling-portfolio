'use client'

import { motion, useReducedMotion } from 'framer-motion'

import { HEADLINE_METRICS } from './makings-of-ispect-data'

export function MigrationSparkStrip() {
  const prefersReducedMotion = useReducedMotion()

  return (
    <div
      className="not-prose my-10 grid grid-cols-2 gap-x-6 gap-y-6 border-y border-white/[0.08] py-6 sm:grid-cols-4"
      aria-label="iSpect migration key figures"
    >
      {HEADLINE_METRICS.map((item, idx) => (
        <motion.div
          key={item.label}
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
          whileInView={
            prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }
          }
          viewport={{ once: true, amount: 'some' }}
          transition={
            prefersReducedMotion
              ? { duration: 0.2 }
              : {
                  type: 'spring',
                  bounce: 0,
                  duration: 0.45,
                  delay: idx * 0.045,
                }
          }
          className="min-w-0"
        >
          <p className="text-[12px] leading-snug text-zinc-500">{item.label}</p>
          <p
            className={`mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums ${
              'accent' in item && item.accent
                ? 'text-emerald-400'
                : 'text-white'
            }`}
          >
            {item.value}
          </p>
          <p className="mt-1 text-[12px] leading-snug text-zinc-400">
            {item.detail}
          </p>
        </motion.div>
      ))}
    </div>
  )
}
