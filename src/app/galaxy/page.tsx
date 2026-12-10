import type { Metadata } from 'next'

import { GithubActivityChart } from '@/components/github-activity/GithubActivityChart'

export const metadata: Metadata = {
  title: 'Galaxy Stream',
  robots: { index: false, follow: false },
}

export default function GalaxyPage() {
  return (
    <div className="fixed inset-0 z-50 flex h-screen w-screen items-center justify-center overflow-hidden bg-black">
      <div className="w-full">
        <GithubActivityChart bare />
      </div>
    </div>
  )
}
