import { type Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'

import { ChromePillLink } from '@/components/HeroNavPills'
import MakingsOfIspectPost from '@/content/makings-of-ispect.mdx'
import { mediaUrl } from '@/lib/media-url'

const ogImage = mediaUrl('bundled/craft/ispect-header.jpg')

const PAGE_TITLE = 'The makings of iSpect'
const PAGE_DESCRIPTION =
  'Moving 1.24 million Swedish building defects off 11 legacy servers onto one searchable database in Stockholm so the industry can learn from them.'

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: '/artifacts/makings-of-ispect',
  },
  openGraph: {
    title: `${PAGE_TITLE} - Sebastian Selling`,
    description: PAGE_DESCRIPTION,
    url: '/artifacts/makings-of-ispect',
    type: 'article',
    publishedTime: '2026-12-25T12:00:00.000Z',
    images: [
      {
        url: ogImage,
        width: 1200,
        height: 630,
        alt: 'The makings of iSpect — 1.24 million construction defects onto one Stockholm stack',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${PAGE_TITLE} - Sebastian Selling`,
    description: PAGE_DESCRIPTION,
    images: [ogImage],
  },
}

export default function MakingsOfIspectPage() {
  return (
    <article className="mx-auto w-full max-w-[668px] pt-4 pb-24 sm:pt-8">
      <header className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 font-mono text-[12px] text-zinc-400">
            <span
              className="size-1.5 rounded-full bg-emerald-400"
              aria-hidden="true"
            />
            <span>The makings of iSpect</span>
            <span className="text-zinc-700" aria-hidden="true">
              ·
            </span>
            <time dateTime="2026-12-25" className="text-zinc-500 tabular-nums">
              Dec 2026
            </time>
          </p>

          <ChromePillLink
            href="https://ispect.se"
            external
            data-cuelume-hover="tick"
            className="h-8"
          >
            <span className="text-[13px]">ispect.se</span>
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </ChromePillLink>
        </div>

        <h1 className="text-[1.75rem] leading-[1.2] font-medium tracking-[-0.025em] text-balance text-white sm:text-[2.125rem]">
          Moving 1.24 million construction defects into one database so we can
          learn from them
        </h1>
      </header>

      <div
        className="prose prose-invert prose-headings:mt-14 prose-headings:mb-4 prose-headings:font-medium prose-headings:tracking-[-0.02em] prose-headings:text-balance prose-headings:text-white prose-h2:text-[1.25rem] prose-h2:leading-[1.35] sm:prose-h2:text-[1.375rem] prose-p:text-[15px] prose-p:leading-[1.75] prose-p:text-pretty prose-p:text-zinc-300 sm:prose-p:text-[16px] prose-strong:font-medium prose-strong:text-white prose-em:text-zinc-200 prose-a:text-white prose-a:underline prose-a:decoration-white/30 prose-a:underline-offset-4 hover:prose-a:decoration-white mt-10 max-w-none"
        data-mdx-content
      >
        <MakingsOfIspectPost />
      </div>

      <footer className="mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-8 text-[13px] text-zinc-500">
        <Link
          href="/"
          data-cuelume-hover="tick"
          className="inline-flex items-center gap-1.5 text-zinc-400 no-underline transition-colors hover:text-white"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Home</span>
        </Link>

        <div className="flex items-center gap-5">
          <Link
            href="/artifacts"
            data-cuelume-hover="tick"
            className="text-zinc-400 no-underline transition-colors hover:text-white"
          >
            All artifacts
          </Link>
          <a
            href="https://ispect.se"
            target="_blank"
            rel="noopener noreferrer"
            data-cuelume-hover="tick"
            className="inline-flex items-center gap-1 text-zinc-400 no-underline transition-colors hover:text-white"
          >
            <span>ispect.se</span>
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </a>
        </div>
      </footer>
    </article>
  )
}
