import type {
  GithubActivityDay,
  GithubProjectSeries,
} from '@/lib/github-activity'

export interface GalaxyStrandPalette {
  color: string
  /** [edge, mid, core] RGB tuples in 0..1 for luminous strata. */
  ramp: readonly [
    readonly [number, number, number],
    readonly [number, number, number],
    readonly [number, number, number],
  ]
}

export const MAX_GALAXY_STRANDS = 8

/** Vercel Galaxy-inspired cosmic palette for up to 8 strands. */
export const GALAXY_PALETTE: readonly GalaxyStrandPalette[] = [
  {
    color: '#e8793a', // ember orange
    ramp: [
      [0.48, 0.16, 0.06],
      [0.92, 0.48, 0.2],
      [1.0, 0.88, 0.64],
    ],
  },
  {
    color: '#a78bfa', // cosmic violet
    ramp: [
      [0.28, 0.14, 0.5],
      [0.6, 0.44, 0.96],
      [0.92, 0.84, 1.0],
    ],
  },
  {
    color: '#5b8def', // sapphire blue
    ramp: [
      [0.12, 0.22, 0.54],
      [0.36, 0.56, 0.96],
      [0.78, 0.89, 1.0],
    ],
  },
  {
    color: '#34d399', // emerald teal
    ramp: [
      [0.06, 0.34, 0.3],
      [0.18, 0.78, 0.62],
      [0.74, 0.98, 0.9],
    ],
  },
  {
    color: '#ec4899', // magenta rose
    ramp: [
      [0.46, 0.1, 0.32],
      [0.9, 0.32, 0.62],
      [1.0, 0.78, 0.9],
    ],
  },
  {
    color: '#eab308', // solar gold
    ramp: [
      [0.46, 0.32, 0.06],
      [0.9, 0.7, 0.14],
      [1.0, 0.94, 0.66],
    ],
  },
  {
    color: '#38bdf8', // ice cyan
    ramp: [
      [0.08, 0.3, 0.48],
      [0.24, 0.72, 0.96],
      [0.78, 0.94, 1.0],
    ],
  },
  {
    color: '#a1a1aa', // silver dust
    ramp: [
      [0.28, 0.28, 0.32],
      [0.64, 0.64, 0.7],
      [0.95, 0.95, 0.98],
    ],
  },
] as const

export interface GalaxyStrand {
  id: string
  label: string
  color: string
  ramp: GalaxyStrandPalette['ramp']
  total: number
  /** Daily values aligned 1:1 with `days`. */
  values: number[]
}

/**
 * Packed per-particle float layout (12 floats = 48 bytes per particle):
 * [0] x0         (0..1 starting horizontal coordinate for advection)
 * [1] t0         (0..1 relative position within ribbon, or raw y for stars)
 * [2] size       (CSS px radius)
 * [3] alpha      (0..1 base opacity)
 * [4] r          (0..1)
 * [5] g          (0..1)
 * [6] b          (0..1)
 * [7] kindSeries (-1 = star, 0..7 = sand grain on ribbon s, 10..17 = spark on ribbon s-10)
 * [8] phase      (0..TAU)
 * [9] flowSpeed  (horizontal advection speed in screen-widths / sec)
 * [10] ridge     (0..1 proximity to luminous spine)
 * [11] strand    (0..1 stratum index for travelling light waves)
 */
export const FLOATS_PER_PARTICLE = 12
export const STREAM_SAMPLES = 160

export interface RibbonBand {
  seriesIndex: number
  /** Top edge y in 0..1 at each sampled column. */
  y0: Float32Array
  /** Bottom edge y in 0..1 at each sampled column. */
  y1: Float32Array
  /** Peak label anchor in 0..1 coordinates. */
  labelX: number
  labelY: number
}

export interface StreamgraphModel {
  days: GithubActivityDay[]
  strands: GalaxyStrand[]
  columns: number
  seriesCount: number
  ribbons: RibbonBand[]
  /** Interleaved [y0, y1] pairs of length seriesCount * columns * 2 for GPU curve advection. */
  ribbonCurves: Float32Array
  particles: Float32Array
  particleCount: number
}

export interface HoverSample {
  dayIndex: number
  day: GithubActivityDay
  xNorm: number
  /** Hovered strand index (0..seriesCount-1). */
  seriesIndex: number
  anchorYNorm: number
}

const TOTAL_SAND_BUDGET = 48000
const TOTAL_SPARK_BUDGET = 1600
const BACKGROUND_STARS = 1200

function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function catmullRom(
  p0: number,
  p1: number,
  p2: number,
  p3: number,
  t: number,
): number {
  const t2 = t * t
  const t3 = t2 * t
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  )
}

function sampleSmoothSeries(
  values: readonly number[],
  columns: number,
): Float32Array {
  const out = new Float32Array(columns)
  const n = values.length
  if (n === 0) {
    return out
  }
  if (n === 1) {
    out.fill(values[0] ?? 0)
    return out
  }
  for (let col = 0; col < columns; col += 1) {
    const pos = (col / (columns - 1)) * (n - 1)
    const i1 = Math.min(Math.floor(pos), n - 1)
    const t = pos - i1
    const i0 = Math.max(0, i1 - 1)
    const i2 = Math.min(n - 1, i1 + 1)
    const i3 = Math.min(n - 1, i1 + 2)
    const raw = catmullRom(
      values[i0] ?? 0,
      values[i1] ?? 0,
      values[i2] ?? 0,
      values[i3] ?? 0,
      t,
    )
    out[col] = Math.max(0.05, raw)
  }
  return out
}

function mix3(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): [number, number, number] {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ]
}

/** Per-project brand colours, matched by a substring of the repo id or name. */
const PROJECT_COLOR_OVERRIDES: readonly (GalaxyStrandPalette & {
  match: string
})[] = [
  {
    match: 'ispect',
    // bright blue-white
    color: '#d6ecff',
    ramp: [
      [0.2, 0.4, 0.8],
      [0.6, 0.82, 1.0],
      [0.97, 0.99, 1.0],
    ],
  },
  {
    match: 'besiktningsman',
    // dark blue
    color: '#1e40af',
    ramp: [
      [0.03, 0.07, 0.24],
      [0.1, 0.2, 0.52],
      [0.36, 0.5, 0.9],
    ],
  },
]

export function buildStrandsFromData(
  days: GithubActivityDay[],
  projects: GithubProjectSeries[],
): GalaxyStrand[] {
  const activityDefs: readonly {
    id: keyof Omit<GithubActivityDay, 'date'>
    label: string
  }[] = [
    { id: 'contributions', label: 'Contributions' },
    { id: 'prsOpened', label: 'PRs opened' },
    { id: 'prsMerged', label: 'PRs merged' },
  ]

  const maxProjects = MAX_GALAXY_STRANDS - activityDefs.length
  const projectStrands: GalaxyStrand[] = projects
    .filter((proj) => proj.totalCommits >= 15)
    .slice(0, maxProjects)
    .map((proj, idx) => {
      const override = PROJECT_COLOR_OVERRIDES.find((entry) => {
        const haystack = `${proj.id} ${proj.name}`.toLowerCase()
        return haystack.includes(entry.match)
      })
      const palette =
        override ??
        GALAXY_PALETTE[idx % GALAXY_PALETTE.length] ??
        GALAXY_PALETTE[0]!
      return {
        id: proj.id,
        label: proj.name,
        color: palette.color,
        ramp: palette.ramp,
        total: proj.totalCommits,
        values: proj.dailyCommits,
      }
    })

  const activityStrands: GalaxyStrand[] = activityDefs.map((def, idx) => {
    const paletteIndex = projectStrands.length + idx
    const palette =
      GALAXY_PALETTE[paletteIndex % GALAXY_PALETTE.length] ?? GALAXY_PALETTE[0]!
    const values = days.map((d) => d[def.id])
    return {
      id: def.id,
      label: def.label,
      color: palette.color,
      ramp: palette.ramp,
      total: values.reduce((a, b) => a + b, 0),
      values,
    }
  })

  return [...projectStrands, ...activityStrands]
}

export function buildStreamgraphModel(
  days: GithubActivityDay[],
  projects: GithubProjectSeries[],
): StreamgraphModel {
  const columns = STREAM_SAMPLES
  const strands = buildStrandsFromData(days, projects)
  const seriesCount = Math.max(1, strands.length)

  // Normalize each strand against its own peak (blended softly with globalMax)
  // and compress spikes with a sqrt curve so high-activity months swell boldly
  // while quieter months stay lush and legible across all 12 months.
  const globalMax = Math.max(1, ...strands.flatMap((s) => s.values))

  const smoothed = strands.map((strand) => {
    const strandMax = Math.max(1, ...strand.values)
    const relativeWeight = Math.pow(strandMax / globalMax, 0.22)
    const normalized = strand.values.map(
      (v) => Math.pow(Math.max(0, v) / strandMax, 0.55) * relativeWeight + 0.14,
    )
    return sampleSmoothSeries(normalized, columns)
  })

  const totals = new Float32Array(columns)
  let maxTotal = 0.001
  for (let c = 0; c < columns; c += 1) {
    let sum = 0
    for (let s = 0; s < seriesCount; s += 1) {
      sum += smoothed[s]?.[c] ?? 0
    }
    totals[c] = sum
    if (sum > maxTotal) {
      maxTotal = sum
    }
  }

  // Place the streamgraph further down in the card so the hero copy and pills
  // at the top have generous breathing room and peak days can expand boldly.
  const centerY = 0.5
  const maxBandSpan = 0.68

  const ribbons: RibbonBand[] = []
  for (let s = 0; s < seriesCount; s += 1) {
    ribbons.push({
      seriesIndex: s,
      y0: new Float32Array(columns),
      y1: new Float32Array(columns),
      labelX: 0.5,
      labelY: centerY,
    })
  }

  const ribbonCurves = new Float32Array(seriesCount * columns * 2)

  for (let c = 0; c < columns; c += 1) {
    const xNorm = c / (columns - 1)
    const total = Math.max(0.0001, totals[c] ?? 0.0001)
    // Vercel-style share streamgraph: every month fills a lush envelope (66%–100%
    // of maxBandSpan), swelling smoothly on higher-activity months without ever
    // collapsing quiet months into a thin cord.
    const activityLift = Math.pow(total / maxTotal, 0.5)
    const span = maxBandSpan * (0.66 + 0.34 * activityLift)
    const wave =
      Math.sin(xNorm * Math.PI * 2.4 + 0.4) * 0.036 +
      Math.sin(xNorm * Math.PI * 5.1 - 0.8) * 0.016
    let cursor = centerY + wave - span * 0.5

    for (let s = 0; s < seriesCount; s += 1) {
      const share = (smoothed[s]?.[c] ?? 0) / total
      const h = share * span
      const ribbon = ribbons[s]
      if (ribbon) {
        ribbon.y0[c] = cursor
        ribbon.y1[c] = cursor + h
      }
      const curveIdx = (s * columns + c) * 2
      ribbonCurves[curveIdx] = cursor
      ribbonCurves[curveIdx + 1] = cursor + h
      cursor += h
    }
  }

  // Spread inline labels across distinct, padded horizontal slots so they never collide.
  const slotSpan = 0.84 / seriesCount
  for (let s = 0; s < seriesCount; s += 1) {
    const ribbon = ribbons[s]
    if (!ribbon) continue
    const winStart = 0.08 + s * slotSpan + slotSpan * 0.15
    const winEnd = Math.min(0.94, 0.08 + (s + 1) * slotSpan - slotSpan * 0.15)
    const cStart = Math.floor(winStart * (columns - 1))
    const cEnd = Math.max(cStart + 1, Math.floor(winEnd * (columns - 1)))
    let bestCol = Math.floor((cStart + cEnd) * 0.5)
    let bestThickness = -1
    for (let c = cStart; c <= cEnd; c += 1) {
      const thickness = (ribbon.y1[c] ?? 0) - (ribbon.y0[c] ?? 0)
      if (thickness > bestThickness) {
        bestThickness = thickness
        bestCol = c
      }
    }
    ribbon.labelX = bestCol / (columns - 1)
    ribbon.labelY =
      ((ribbon.y0[bestCol] ?? 0) + (ribbon.y1[bestCol] ?? 0)) * 0.5
  }

  const sandPerRibbon = Math.floor(TOTAL_SAND_BUDGET / seriesCount)
  const sparksPerRibbon = Math.floor(TOTAL_SPARK_BUDGET / seriesCount)
  const totalParticles =
    BACKGROUND_STARS + seriesCount * (sandPerRibbon + sparksPerRibbon)
  const particles = new Float32Array(totalParticles * FLOATS_PER_PARTICLE)
  const rand = mulberry32(20261210)
  let offset = 0

  // 1. Background starfield (spans the chart box down to the month row)
  for (let i = 0; i < BACKGROUND_STARS; i += 1) {
    const x = rand()
    const y = 0.02 + rand() * 0.92
    const topFade = y < 0.14 ? (y - 0.02) / 0.12 : 1
    const bottomFade = y > 0.86 ? 1 - (y - 0.86) / 0.08 : 1
    const edgeFade = Math.min(topFade, bottomFade)
    const isHeroStar = rand() < 0.08
    const size = isHeroStar ? 1.4 + rand() * 1.2 : 0.65 + rand() * 0.95
    const baseAlpha = isHeroStar ? 0.52 + rand() * 0.35 : 0.2 + rand() * 0.34
    const alpha = baseAlpha * Math.max(0, edgeFade)
    const tint = 0.88 + rand() * 0.12
    particles[offset] = x
    particles[offset + 1] = y
    particles[offset + 2] = size
    particles[offset + 3] = alpha
    particles[offset + 4] = tint
    particles[offset + 5] = tint
    particles[offset + 6] = Math.min(1, tint + 0.05)
    particles[offset + 7] = -1
    particles[offset + 8] = rand() * Math.PI * 2
    particles[offset + 9] = 0.002 + rand() * 0.004
    particles[offset + 10] = 0
    particles[offset + 11] = 0
    offset += FLOATS_PER_PARTICLE
  }

  // 2. Liquid sand grains flowing along ribbon strata
  const strandCount = 6
  for (let s = 0; s < seriesCount; s += 1) {
    const strand = strands[s]
    if (!strand) continue
    const [edgeRgb, midRgb, coreRgb] = strand.ramp

    for (let i = 0; i < sandPerRibbon; i += 1) {
      const x0 = rand()
      const isStratum = rand() < 0.48
      let t0: number
      let ridge: number
      let strandNorm: number

      if (isStratum) {
        const strandIdx = Math.floor(rand() * strandCount)
        strandNorm = strandIdx / (strandCount - 1)
        const baseT = (strandIdx + 0.5) / strandCount
        const jitter = (rand() - 0.5) * 0.042
        t0 = Math.min(0.98, Math.max(0.02, baseT + jitter))
        const distFromCenter = Math.abs(strandNorm - 0.5) * 2
        ridge = 1 - distFromCenter * 0.65
      } else {
        t0 = (rand() + rand() + rand()) / 3
        strandNorm = t0
        ridge = (1 - Math.abs(2 * t0 - 1)) * 0.72
      }

      const colorMix = Math.min(1, Math.max(0, ridge * 0.82 + rand() * 0.24))
      const rgb =
        colorMix < 0.55
          ? mix3(edgeRgb, midRgb, colorMix / 0.55)
          : mix3(midRgb, coreRgb, (colorMix - 0.55) / 0.45)

      const size = isStratum
        ? 0.95 + ridge * 0.9 + rand() * 0.48
        : 0.75 + ridge * 0.68 + rand() * 0.52
      const alpha = isStratum
        ? 0.24 + ridge * 0.34 + rand() * 0.12
        : 0.09 + ridge * 0.18 + rand() * 0.09

      const flowSpeed = 0.012 + ridge * 0.022 + rand() * 0.01

      particles[offset] = x0
      particles[offset + 1] = t0
      particles[offset + 2] = size
      particles[offset + 3] = alpha
      particles[offset + 4] = rgb[0]
      particles[offset + 5] = rgb[1]
      particles[offset + 6] = rgb[2]
      particles[offset + 7] = s
      particles[offset + 8] = rand() * Math.PI * 2
      particles[offset + 9] = flowSpeed
      particles[offset + 10] = ridge
      particles[offset + 11] = strandNorm
      offset += FLOATS_PER_PARTICLE
    }

    // 3. Glinting sparks
    for (let i = 0; i < sparksPerRibbon; i += 1) {
      const x0 = rand()
      const t0 = 0.15 + rand() * 0.7
      const rgb = mix3(midRgb, [1.0, 0.98, 0.94], 0.55 + rand() * 0.45)
      const size = 1.6 + rand() * 1.5
      const alpha = 0.45 + rand() * 0.45
      const flowSpeed = 0.028 + rand() * 0.032

      particles[offset] = x0
      particles[offset + 1] = t0
      particles[offset + 2] = size
      particles[offset + 3] = alpha
      particles[offset + 4] = rgb[0]
      particles[offset + 5] = rgb[1]
      particles[offset + 6] = rgb[2]
      particles[offset + 7] = 10 + s
      particles[offset + 8] = rand() * Math.PI * 2
      particles[offset + 9] = flowSpeed
      particles[offset + 10] = 1.0
      particles[offset + 11] = rand()
      offset += FLOATS_PER_PARTICLE
    }
  }

  return {
    days,
    strands,
    columns,
    seriesCount,
    ribbons,
    ribbonCurves,
    particles,
    particleCount: totalParticles,
  }
}

export function sampleStreamAtPointer(
  model: StreamgraphModel,
  xNorm: number,
  yNorm: number,
  lockedSeries: number | null,
): HoverSample | null {
  if (model.days.length === 0) {
    return null
  }
  const clampedX = Math.min(1, Math.max(0, xNorm))
  const dayIndex = Math.min(
    model.days.length - 1,
    Math.max(0, Math.round(clampedX * (model.days.length - 1))),
  )
  const day = model.days[dayIndex]
  if (!day) {
    return null
  }

  const col = Math.min(
    model.columns - 1,
    Math.max(0, Math.round(clampedX * (model.columns - 1))),
  )

  let seriesIndex = lockedSeries ?? 0
  if (lockedSeries === null) {
    let bestDist = Number.POSITIVE_INFINITY
    for (const ribbon of model.ribbons) {
      const y0 = ribbon.y0[col] ?? 0
      const y1 = ribbon.y1[col] ?? 0
      if (yNorm >= y0 && yNorm <= y1) {
        seriesIndex = ribbon.seriesIndex
        bestDist = 0
        break
      }
      const mid = (y0 + y1) * 0.5
      const dist = Math.abs(yNorm - mid)
      if (dist < bestDist) {
        bestDist = dist
        seriesIndex = ribbon.seriesIndex
      }
    }
  }

  const activeRibbon = model.ribbons[seriesIndex] ?? model.ribbons[0]
  const anchorYNorm = activeRibbon
    ? ((activeRibbon.y0[col] ?? 0) + (activeRibbon.y1[col] ?? 0)) * 0.5
    : 0.69

  return {
    dayIndex,
    day,
    xNorm: clampedX,
    seriesIndex,
    anchorYNorm,
  }
}
