export type YearlyDefectPoint = {
  year: number
  annual: number
  cumulative: number
  projects: number
}

export type MonthlyPacePoint = {
  month: string
  updates: number
  phase: 'foundation' | 'cutover'
}

export type DailySwitchoverPoint = {
  day: string
  web: number
  ipad: number
}

export type StructuredCoverageMetric = {
  label: string
  detail: string
  pct: number
}

export type BeforeAfterRow = {
  area: string
  before: string
  after: string
}

export type SpeedBenchmark = {
  label: string
  context: string
  beforeLabel: string
  afterLabel: string
  multiplier: string
  afterBarPct: number
}

export const HEADLINE_METRICS = [
  {
    label: '13-year dataset',
    value: '1.24M',
    detail: 'defects across 4,903 projects',
  },
  {
    label: 'Photos & PDFs',
    value: '105,306',
    detail: '31.7 GB in Stockholm storage',
  },
  {
    label: 'Stack collapsed',
    value: '11 → 1',
    detail: 'servers to one Stockholm DB',
  },
  {
    label: 'Heavy project load',
    value: '52x',
    detail: '6.4s down to 0.12s',
    accent: true,
  },
] as const

export const YEARLY_DEFECTS: readonly YearlyDefectPoint[] = [
  { year: 2014, annual: 61_470, cumulative: 61_470, projects: 394 },
  { year: 2015, annual: 69_004, cumulative: 130_474, projects: 635 },
  { year: 2016, annual: 129_937, cumulative: 260_411, projects: 803 },
  { year: 2017, annual: 196_432, cumulative: 456_843, projects: 615 },
  { year: 2018, annual: 214_330, cumulative: 671_173, projects: 549 },
  { year: 2019, annual: 216_434, cumulative: 887_607, projects: 322 },
  { year: 2020, annual: 106_148, cumulative: 993_755, projects: 297 },
  { year: 2021, annual: 68_689, cumulative: 1_062_444, projects: 266 },
  { year: 2022, annual: 68_333, cumulative: 1_130_777, projects: 297 },
  { year: 2023, annual: 80_403, cumulative: 1_211_180, projects: 260 },
  { year: 2024, annual: 16_698, cumulative: 1_227_878, projects: 150 },
  { year: 2025, annual: 8_122, cumulative: 1_236_000, projects: 96 },
  { year: 2026, annual: 5_711, cumulative: 1_242_463, projects: 219 },
]

export const STRUCTURED_COVERAGE: readonly StructuredCoverageMetric[] = [
  {
    label: 'Named room or space',
    detail: '1,242,231 defects · 167 space types',
    pct: 99.98,
  },
  {
    label: 'Swedish defect code',
    detail: '1,239,049 defects · 216,913 unique descriptions',
    pct: 99.73,
  },
  {
    label: 'Measured contractor fix time',
    detail: '257,037 defects with recorded closeout duration',
    pct: 20.7,
  },
  {
    label: 'Photo paired with label',
    detail: '63,771 defects linked to site photos in Stockholm',
    pct: 5.1,
  },
]

export const MONTHLY_REBUILD_PACE: readonly MonthlyPacePoint[] = [
  { month: 'Apr', updates: 42, phase: 'foundation' },
  { month: 'May', updates: 419, phase: 'foundation' },
  { month: 'Jun', updates: 826, phase: 'foundation' },
  { month: 'Jul', updates: 638, phase: 'foundation' },
  { month: 'Aug', updates: 43, phase: 'foundation' },
  { month: 'Sep', updates: 46, phase: 'foundation' },
  { month: 'Oct', updates: 588, phase: 'cutover' },
  { month: 'Nov', updates: 430, phase: 'cutover' },
  { month: 'Dec', updates: 630, phase: 'cutover' },
]

export const DAILY_SWITCHOVER_PACE: readonly DailySwitchoverPoint[] = [
  { day: '13', web: 24, ipad: 6 },
  { day: '14', web: 32, ipad: 0 },
  { day: '15', web: 3, ipad: 7 },
  { day: '16', web: 27, ipad: 16 },
  { day: '17', web: 3, ipad: 6 },
  { day: '18', web: 1, ipad: 0 },
  { day: '19', web: 14, ipad: 15 },
  { day: '20', web: 34, ipad: 34 },
  { day: '21', web: 18, ipad: 23 },
  { day: '22', web: 14, ipad: 20 },
  { day: '23', web: 17, ipad: 18 },
  { day: '24', web: 7, ipad: 4 },
  { day: '25', web: 5, ipad: 0 },
]

export const BEFORE_AFTER_ROWS: readonly BeforeAfterRow[] = [
  {
    area: 'Hosting & database',
    before: '11 self-managed servers (352 GB RAM for database and sync alone)',
    after: '1 managed database in Stockholm (9.5 GB, Swedish data residency)',
  },
  {
    area: 'Web portal',
    before: 'Split across two web apps and a 162,000-line legacy backend',
    after: 'One unified web portal (203 pages, 2,657 automated tests)',
  },
  {
    area: 'iPad field app',
    before: '2013 codebase spread across 1,050 legacy files',
    after:
      'Rebuilt modern iPad app (v3.0), offline-first for concrete basements',
  },
  {
    area: 'Photos & reports',
    before: 'Spread across third-party hosts and legacy file boxes',
    after: '105,306 photos, verdicts, and documents (31.7 GB) in Stockholm',
  },
  {
    area: 'Customer emails',
    before: 'Legacy mail pipeline and separate webhook server',
    after: 'All 30 Swedish email templates moved to EU delivery',
  },
]

export const SPEED_BENCHMARKS: readonly SpeedBenchmark[] = [
  {
    label: 'Filter 36,800 defects',
    context: 'Brf Haga Nova housing project',
    beforeLabel: '6.4s',
    afterLabel: '0.12s',
    multiplier: '52x faster',
    afterBarPct: 2.5,
  },
  {
    label: 'Heavy contact lookup',
    context: '100-record permission check',
    beforeLabel: '22.1s',
    afterLabel: '0.02s',
    multiplier: '1,150x faster',
    afterBarPct: 1,
  },
  {
    label: 'Personal project list',
    context: 'Scoped admin and inspector view',
    beforeLabel: '5.5s',
    afterLabel: '0.73s',
    multiplier: '7.6x faster',
    afterBarPct: 13.2,
  },
]
