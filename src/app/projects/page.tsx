import { type Metadata } from 'next'
import ProjectsList from '@/components/ProjectsList'

export const metadata: Metadata = {
  title: 'Projects',
  description:
    'Selected builds, experiments, and client work — design and agentic engineering.',
  openGraph: {
    title: 'Projects',
    description:
      'Selected builds, experiments, and client work — design and agentic engineering.',
    url: '/projects',
    type: 'website',
  },
  twitter: {
    title: 'Projects',
    description:
      'Selected builds, experiments, and client work — design and agentic engineering.',
  },
}

export default function ProjectsPage() {
  return (
    <div className="mx-auto min-h-screen max-w-5xl py-8">
      <ProjectsList entranceDelayMs={100} />
    </div>
  )
}
