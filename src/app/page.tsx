import dynamic from 'next/dynamic'

import { HomeHero } from '@/components/HomeHero'
import { HomeHeroCopy } from '@/components/HeroNavPills'

const GithubActivityChart = dynamic(
  () =>
    import('@/components/github-activity/GithubActivityChart').then(
      (mod) => mod.GithubActivityChart,
    ),
  { loading: () => <div style={{ height: 360 }} /> },
)

export default function Home() {
  return (
    <HomeHero>
      <section className="w-full pt-6 pb-[11px] sm:pt-8">
        <HomeHeroCopy />
      </section>
      <section className="dark w-full pt-8">
        <div className="min-h-[360px]">
          <GithubActivityChart />
        </div>
      </section>
    </HomeHero>
  )
}
