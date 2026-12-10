export interface GithubActivityDay {
  date: string
  contributions: number
  commits: number
  prsOpened: number
  prsMerged: number
}

export interface GithubActivityTotals {
  contributions: number
  commits: number
  prsOpened: number
  prsMerged: number
}

export interface GithubProjectSeries {
  id: string
  name: string
  isPrivate: boolean
  totalCommits: number
  /** Daily commit counts aligned 1:1 with `days`. */
  dailyCommits: number[]
}

export interface GithubActivityResponse {
  generatedAt: string
  source: 'graphql' | 'public-events'
  days: GithubActivityDay[]
  totals: GithubActivityTotals
  projects: GithubProjectSeries[]
  stale?: boolean
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isUnknownArray(value: unknown): value is unknown[] {
  return Array.isArray(value)
}

interface MonthBucket {
  key: string
  fromDate: string
  toDate: string
  fromIso: string
  toIso: string
}

interface MonthRange {
  keys: string[]
  buckets: MonthBucket[]
  start: Date
  today: Date
}

function buildMonthRange(): MonthRange {
  const now = new Date()
  const currentYear = now.getUTCFullYear()
  const currentMonth = now.getUTCMonth()
  const buckets: MonthBucket[] = []

  for (let i = 11; i >= 0; i -= 1) {
    const startOfMonth = new Date(Date.UTC(currentYear, currentMonth - i, 1))
    const endOfMonth =
      i === 0
        ? new Date(
            Date.UTC(
              now.getUTCFullYear(),
              now.getUTCMonth(),
              now.getUTCDate(),
              23,
              59,
              59,
            ),
          )
        : new Date(
            Date.UTC(
              startOfMonth.getUTCFullYear(),
              startOfMonth.getUTCMonth() + 1,
              0,
              23,
              59,
              59,
            ),
          )
    const key = startOfMonth.toISOString().slice(0, 7)
    const fromDate = startOfMonth.toISOString().slice(0, 10)
    const toDate = endOfMonth.toISOString().slice(0, 10)
    buckets.push({
      key,
      fromDate,
      toDate,
      fromIso: `${fromDate}T00:00:00Z`,
      toIso: `${toDate}T23:59:59Z`,
    })
  }

  const start = new Date(Date.UTC(currentYear, currentMonth - 11, 1))
  return {
    keys: buckets.map((b) => b.key),
    buckets,
    start,
    today: now,
  }
}

function emptyCounts(keys: string[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const key of keys) {
    map.set(key, 0)
  }
  return map
}

interface DayMaps {
  contributions: Map<string, number>
  commits: Map<string, number>
  prsOpened: Map<string, number>
  prsMerged: Map<string, number>
}

function totalsFromMaps(
  maps: DayMaps,
  keys: string[],
): { days: GithubActivityDay[]; totals: GithubActivityTotals } {
  const days: GithubActivityDay[] = keys.map((date) => ({
    date,
    contributions: maps.contributions.get(date) ?? 0,
    commits: maps.commits.get(date) ?? 0,
    prsOpened: maps.prsOpened.get(date) ?? 0,
    prsMerged: maps.prsMerged.get(date) ?? 0,
  }))
  const sum = (key: keyof Omit<GithubActivityDay, 'date'>) =>
    days.reduce((total, day) => total + day[key], 0)
  const totals: GithubActivityTotals = {
    contributions: sum('contributions'),
    commits: sum('commits'),
    prsOpened: sum('prsOpened'),
    prsMerged: sum('prsMerged'),
  }
  return { days, totals }
}

let lastGood: GithubActivityResponse | null = null

const GITHUB_LOGIN = 'mavko'

function aliasKey(date: string): string {
  return date.replace(/-/g, '')
}

function readIssueCount(data: Record<string, unknown>, alias: string): number {
  const node = data[alias]
  return isRecord(node) && typeof node.issueCount === 'number'
    ? node.issueCount
    : 0
}

const CALENDAR_QUERY = `query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
      commitContributionsByRepository(maxRepositories: 25) {
        repository { name nameWithOwner isPrivate }
        contributions(first: 100) {
          nodes { occurredAt commitCount }
        }
      }
    }
  }
}`

/** Split 12 monthly buckets into 6-month batches (12 searches per request) to keep GitHub GraphQL fast. */
const MONTHS_PER_REQUEST = 6

function buildPrSearchQuery(buckets: MonthBucket[]): string {
  const searches = buckets.flatMap((b) => {
    const alias = aliasKey(b.key)
    return [
      `o_${alias}: search(type: ISSUE, query: "author:${GITHUB_LOGIN} is:pr created:${b.fromDate}..${b.toDate}", first: 0) { issueCount }`,
      `m_${alias}: search(type: ISSUE, query: "author:${GITHUB_LOGIN} is:pr is:merged merged:${b.fromDate}..${b.toDate}", first: 0) { issueCount }`,
    ]
  })
  return `query {\n  ${searches.join('\n  ')}\n}`
}

/**
 * Commits per month. `totalCommitContributions` is a range total on
 * `contributionsCollection`, so each month gets its own aliased collection.
 */
function buildCommitQuery(buckets: MonthBucket[]): string {
  const collections = buckets.map((b) => {
    const alias = aliasKey(b.key)
    return `c_${alias}: contributionsCollection(from: "${b.fromIso}", to: "${b.toIso}") { totalCommitContributions }`
  })
  return `query($login: String!) {\n  user(login: $login) {\n    ${collections.join('\n    ')}\n  }\n}`
}

function readCommitCounts(
  data: Record<string, unknown>,
  buckets: MonthBucket[],
  commitMap: Map<string, number>,
): void {
  const user = isRecord(data.user) ? data.user : null
  if (!user) {
    return
  }
  for (const b of buckets) {
    const node = user[`c_${aliasKey(b.key)}`]
    if (isRecord(node) && typeof node.totalCommitContributions === 'number') {
      commitMap.set(b.key, node.totalCommitContributions)
    }
  }
}

async function postGraphQL({
  token,
  query,
  variables,
}: {
  token: string
  query: string
  variables?: Record<string, string>
}): Promise<Record<string, unknown>> {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'sebastianselling-portfolio',
    },
    body: JSON.stringify({ query, variables }),
  })
  if (!response.ok) {
    throw new Error(`GitHub GraphQL HTTP ${response.status}`)
  }
  const json: unknown = await response.json()
  if (!isRecord(json) || !isRecord(json.data)) {
    throw new Error('GitHub GraphQL missing data')
  }
  return json.data
}

function readCalendar(
  data: Record<string, unknown>,
  contributionMap: Map<string, number>,
): void {
  const user = isRecord(data.user) ? data.user : null
  const collection =
    user && isRecord(user.contributionsCollection)
      ? user.contributionsCollection
      : null
  const calendar =
    collection && isRecord(collection.contributionCalendar)
      ? collection.contributionCalendar
      : null
  const weeks = calendar && isUnknownArray(calendar.weeks) ? calendar.weeks : []
  for (const week of weeks) {
    const days =
      isRecord(week) && isUnknownArray(week.contributionDays)
        ? week.contributionDays
        : []
    for (const day of days) {
      if (
        isRecord(day) &&
        typeof day.date === 'string' &&
        typeof day.contributionCount === 'number'
      ) {
        const monthKey = day.date.slice(0, 7)
        if (contributionMap.has(monthKey)) {
          contributionMap.set(
            monthKey,
            (contributionMap.get(monthKey) ?? 0) + day.contributionCount,
          )
        }
      }
    }
  }
}

/** Repos that get their own strand. Everything else rolls into "other repos". */
const SHOWN_REPO_NAMES = [
  'ispect-portal',
  'ispect-api',
  'ispect-ios',
  'bm-landing-page',
  'icontrol-web',
  'icontrol-ios',
] as const
const EXCLUDED_REPOS = ['sitesnap', 'portfolio', 'ispect-os'] as const

function isExcludedRepo(name: string): boolean {
  const lower = name.toLowerCase()
  return EXCLUDED_REPOS.some((term) => lower.includes(term))
}

function isShownRepo(name: string): boolean {
  const lower = name.toLowerCase()
  return SHOWN_REPO_NAMES.some((shown) => lower === shown)
}

function buildProjectSeries(
  repoDaily: Map<
    string,
    { name: string; isPrivate: boolean; byDate: Map<string, number> }
  >,
  keys: string[],
): GithubProjectSeries[] {
  const shown: GithubProjectSeries[] = []
  const rest: GithubProjectSeries[] = []
  for (const [id, info] of repoDaily.entries()) {
    if (isExcludedRepo(info.name) || isExcludedRepo(id)) {
      continue
    }
    const dailyCommits = keys.map((k) => info.byDate.get(k) ?? 0)
    const totalCommits = dailyCommits.reduce((a, b) => a + b, 0)
    if (totalCommits <= 0) continue
    const series: GithubProjectSeries = {
      id,
      name: info.name,
      isPrivate: info.isPrivate,
      totalCommits,
      dailyCommits,
    }
    if (isShownRepo(info.name)) {
      shown.push(series)
    } else {
      rest.push(series)
    }
  }
  shown.sort((a, b) => b.totalCommits - a.totalCommits)
  const otherDaily = keys.map((_, idx) =>
    rest.reduce((sum, item) => sum + (item.dailyCommits[idx] ?? 0), 0),
  )
  const otherTotal = otherDaily.reduce((a, b) => a + b, 0)
  if (otherTotal > 0) {
    shown.push({
      id: 'other',
      name: 'other repos',
      isPrivate: false,
      totalCommits: otherTotal,
      dailyCommits: otherDaily,
    })
  }
  return shown
}

function readProjectsFromCalendar(
  data: Record<string, unknown>,
  keys: string[],
): GithubProjectSeries[] {
  const user = isRecord(data.user) ? data.user : null
  const collection =
    user && isRecord(user.contributionsCollection)
      ? user.contributionsCollection
      : null
  const byRepo =
    collection && isUnknownArray(collection.commitContributionsByRepository)
      ? collection.commitContributionsByRepository
      : []

  const keySet = new Set(keys)
  const repoDaily = new Map<
    string,
    { name: string; isPrivate: boolean; byDate: Map<string, number> }
  >()

  for (const entry of byRepo) {
    if (!isRecord(entry) || !isRecord(entry.repository)) continue
    const repo = entry.repository
    const name = typeof repo.name === 'string' ? repo.name : ''
    const id =
      typeof repo.nameWithOwner === 'string' ? repo.nameWithOwner : name
    const isPrivate = repo.isPrivate === true
    if (!name || !id) continue

    const contributions = isRecord(entry.contributions)
      ? entry.contributions
      : null
    const nodes =
      contributions && isUnknownArray(contributions.nodes)
        ? contributions.nodes
        : []

    const byDate = new Map<string, number>()
    for (const node of nodes) {
      if (!isRecord(node)) continue
      const monthKey =
        typeof node.occurredAt === 'string' ? node.occurredAt.slice(0, 7) : ''
      const count = typeof node.commitCount === 'number' ? node.commitCount : 0
      if (keySet.has(monthKey) && count > 0) {
        byDate.set(monthKey, (byDate.get(monthKey) ?? 0) + count)
      }
    }
    repoDaily.set(id, { name, isPrivate, byDate })
  }

  return buildProjectSeries(repoDaily, keys)
}

function chunkBuckets<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = []
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size))
  }
  return chunks
}

async function fetchGraphQL(token: string): Promise<GithubActivityResponse> {
  const range = buildMonthRange()
  const maps: DayMaps = {
    contributions: emptyCounts(range.keys),
    commits: emptyCounts(range.keys),
    prsOpened: emptyCounts(range.keys),
    prsMerged: emptyCounts(range.keys),
  }

  const searchChunks = chunkBuckets(range.buckets, MONTHS_PER_REQUEST)
  const commitChunks = chunkBuckets(range.buckets, MONTHS_PER_REQUEST)

  const [calendarData, ...rest] = await Promise.all([
    postGraphQL({
      token,
      query: CALENDAR_QUERY,
      variables: {
        login: GITHUB_LOGIN,
        from: range.start.toISOString(),
        to: range.today.toISOString(),
      },
    }),
    ...searchChunks.map((chunk) =>
      postGraphQL({ token, query: buildPrSearchQuery(chunk) }),
    ),
    ...commitChunks.map((chunk) =>
      postGraphQL({
        token,
        query: buildCommitQuery(chunk),
        variables: { login: GITHUB_LOGIN },
      }),
    ),
  ])

  const searchData = rest.slice(0, searchChunks.length)
  const commitData = rest.slice(searchChunks.length)

  readCalendar(calendarData, maps.contributions)

  for (const data of searchData) {
    for (const key of range.keys) {
      const alias = aliasKey(key)
      if (`o_${alias}` in data) {
        maps.prsOpened.set(key, readIssueCount(data, `o_${alias}`))
        maps.prsMerged.set(key, readIssueCount(data, `m_${alias}`))
      }
    }
  }

  for (const [index, data] of commitData.entries()) {
    const chunk = commitChunks[index] ?? []
    readCommitCounts(data, chunk, maps.commits)
  }

  const { days, totals } = totalsFromMaps(maps, range.keys)
  const projects = readProjectsFromCalendar(calendarData, range.keys)
  return {
    generatedAt: new Date().toISOString(),
    source: 'graphql',
    days,
    totals,
    projects,
  }
}

async function fetchPublicEvents(): Promise<GithubActivityResponse> {
  const range = buildMonthRange()
  const commitMap = emptyCounts(range.keys)
  const openedMap = emptyCounts(range.keys)
  const mergedMap = emptyCounts(range.keys)
  const repoDaily = new Map<
    string,
    { name: string; isPrivate: boolean; byDate: Map<string, number> }
  >()

  const events: unknown[] = []
  for (let page = 1; page <= 3; page += 1) {
    const url = `https://api.github.com/users/mavko/events/public?per_page=100&page=${page}`
    const response = await fetch(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'sebastianselling-portfolio',
      },
    })
    if (!response.ok) {
      throw new Error(`GitHub events HTTP ${response.status}`)
    }
    const json: unknown = await response.json()
    if (!isUnknownArray(json)) {
      break
    }
    events.push(...json)
    if (json.length < 100) {
      break
    }
  }

  for (const event of events) {
    if (!isRecord(event)) {
      continue
    }
    const type = typeof event.type === 'string' ? event.type : ''
    const createdAt =
      typeof event.created_at === 'string' ? event.created_at : ''
    const date = createdAt.slice(0, 7)
    if (type === 'PushEvent') {
      const payload = isRecord(event.payload) ? event.payload : null
      const size = typeof payload?.size === 'number' ? payload.size : null
      const commitsArr = isUnknownArray(payload?.contributions)
        ? payload.contributions
        : null
      const count = size !== null ? size : commitsArr ? commitsArr.length : 0
      if (commitMap.has(date)) {
        commitMap.set(date, (commitMap.get(date) ?? 0) + count)
        const repoObj = isRecord(event.repo) ? event.repo : null
        const fullName = typeof repoObj?.name === 'string' ? repoObj.name : ''
        if (fullName && count > 0) {
          const shortName = fullName.includes('/')
            ? (fullName.split('/')[1] ?? fullName)
            : fullName
          let rec = repoDaily.get(fullName)
          if (!rec) {
            rec = { name: shortName, isPrivate: false, byDate: new Map() }
            repoDaily.set(fullName, rec)
          }
          rec.byDate.set(date, (rec.byDate.get(date) ?? 0) + count)
        }
      }
    } else if (type === 'PullRequestEvent') {
      const payload = isRecord(event.payload) ? event.payload : null
      const action = typeof payload?.action === 'string' ? payload.action : ''
      const pr = isRecord(payload?.pull_request) ? payload.pull_request : null
      const merged = pr?.merged === true
      if (action === 'opened' && openedMap.has(date)) {
        openedMap.set(date, (openedMap.get(date) ?? 0) + 1)
      }
      if (action === 'closed' && merged && mergedMap.has(date)) {
        mergedMap.set(date, (mergedMap.get(date) ?? 0) + 1)
      }
    }
  }

  // Public events only expose pushes, so commits are the best available proxy for contributions.
  const { days, totals } = totalsFromMaps(
    {
      contributions: commitMap,
      commits: commitMap,
      prsOpened: openedMap,
      prsMerged: mergedMap,
    },
    range.keys,
  )

  return {
    generatedAt: new Date().toISOString(),
    source: 'public-events',
    days,
    totals,
    projects: buildProjectSeries(repoDaily, range.keys),
  }
}

export async function getGithubActivity(): Promise<GithubActivityResponse> {
  const token = process.env.GITHUB_ACTIVITY_TOKEN || process.env.GITHUB_TOKEN
  try {
    const result = token ? await fetchGraphQL(token) : await fetchPublicEvents()
    lastGood = result
    return result
  } catch {
    if (lastGood) {
      return { ...lastGood, stale: true }
    }
    const range = buildMonthRange()
    const { days, totals } = totalsFromMaps(
      {
        contributions: emptyCounts(range.keys),
        commits: emptyCounts(range.keys),
        prsOpened: emptyCounts(range.keys),
        prsMerged: emptyCounts(range.keys),
      },
      range.keys,
    )
    return {
      generatedAt: new Date().toISOString(),
      source: token ? 'graphql' : 'public-events',
      days,
      totals,
      projects: [],
      stale: true,
    }
  }
}
