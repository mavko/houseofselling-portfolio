'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowUpRight, Mail } from 'lucide-react'
import { usePathname } from 'next/navigation'

import { CHROME_BORDER_GRADIENT } from '@/components/GlassAvatar'
import { LinkPreview } from '@/components/LinkPreview'
import { PROJECT_PILLS } from '@/content/project-pills'
import { cn } from '@/lib/utils'

const sectionClass =
  'max-w-[42rem] text-[15px] font-medium leading-[1.6] text-[#ededed] text-pretty'

/** Black / white chrome — same ramp as github / ispect pills. */
const BACK_CHROME = CHROME_BORDER_GRADIENT.github

const chromeShellClass =
  'group relative z-0 inline-flex h-10 max-w-full shrink-0 align-middle rounded-full p-px no-underline transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 motion-reduce:hover:scale-100 [@media(hover:hover)_and_(pointer:fine)]:hover:scale-[1.02]'

const chromeInnerClass =
  'relative z-10 inline-flex h-full max-w-full items-center gap-2 rounded-full bg-[#141417] px-3.5 text-base font-medium leading-none text-white'

function HeroNavShell({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return <div className={cn(sectionClass, className)}>{children}</div>
}

/** Pill chrome used by Home back nav and case-study title actions. */
export function ChromePillLink({
  href,
  children,
  className,
  external = false,
  'data-cuelume-hover': cuelumeHover,
}: {
  href: string
  children: ReactNode
  className?: string
  external?: boolean
  'data-cuelume-hover'?: string
}) {
  const classNames = cn(chromeShellClass, className)
  const inner = (
    <>
      <span
        className="pointer-events-none absolute inset-0 rounded-full bg-white/30 transition-opacity duration-150 ease-out [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-0"
        aria-hidden
      />
      <span
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-full opacity-0 transition-opacity duration-150 ease-out motion-reduce:hidden [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100"
        aria-hidden
      >
        <span
          className="absolute top-1/2 left-1/2 aspect-square w-[220%] -translate-x-1/2 -translate-y-1/2 [@media(hover:hover)_and_(pointer:fine)]:group-hover:animate-[spin_1.8s_linear_infinite]"
          style={{ background: BACK_CHROME }}
        />
      </span>
      <span
        className="pointer-events-none absolute inset-0 hidden rounded-full opacity-0 transition-opacity duration-150 ease-out motion-reduce:block [@media(hover:hover)_and_(pointer:fine)]:motion-reduce:group-hover:opacity-100"
        style={{ background: BACK_CHROME }}
        aria-hidden
      />
      <span className={chromeInnerClass}>{children}</span>
    </>
  )

  if (external) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        data-cuelume-hover={cuelumeHover}
        className={classNames}
      >
        {inner}
      </a>
    )
  }

  return (
    <Link href={href} data-cuelume-hover={cuelumeHover} className={classNames}>
      {inner}
    </Link>
  )
}

/** Home: work bio + destination pills. */
export function HomeBioNav({ className }: { className?: string }) {
  return (
    <HeroNavShell className={className}>
      Currently capturing the full flow of field service industries developing:
      <br />
      inspections enterprise app:{' '}
      <LinkPreview url="https://ispect.se" avatar="sky" external>
        ispect.se
      </LinkPreview>
      <br />
      quality control enterprise app:{' '}
      <LinkPreview url="https://icontrolapp.se" avatar="about" external>
        icontrolapp.se
      </LinkPreview>{' '}
      (overhaul coming)
      <br />
      real estate inspections services:{' '}
      <LinkPreview url="https://www.besiktningsman.se" avatar="bm" external>
        besiktningsman.se
      </LinkPreview>
      <br />
      property management services:{' '}
      <LinkPreview
        url="https://www.dinfastighetsforvaltare.se/"
        avatar="dff"
        external
      >
        dinfastighetsforvaltare.se
      </LinkPreview>
    </HeroNavShell>
  )
}

/** Home: site nav woven into a sentence, same pill + orb pattern. */
export function HomeSiteNav({ className }: { className?: string }) {
  return (
    <HeroNavShell className={className}>
      Can read{' '}
      <LinkPreview url="/about" avatar="about">
        About me
      </LinkPreview>{' '}
      check{' '}
      <LinkPreview url="/projects" avatar="projects">
        Projects
      </LinkPreview>{' '}
      or catch my{' '}
      <LinkPreview url="/visuals" avatar="visuals">
        Visuals
      </LinkPreview>{' '}
      Active on{' '}
      <LinkPreview url="https://x.com/houseofselling" avatar="x" external>
        houseofselling
      </LinkPreview>{' '}
      <LinkPreview
        url="https://www.cosmos.so/houseofselling"
        avatar="cosmos"
        external
      >
        Cosmos
      </LinkPreview>{' '}
      Nerd stats{' '}
      <LinkPreview url="/cursor" avatar="cursor">
        Cursor
      </LinkPreview>{' '}
      &amp;{' '}
      <LinkPreview url="https://github.com/mavko" avatar="github" external>
        Github
      </LinkPreview>
    </HeroNavShell>
  )
}

export function HomeHeroCopy() {
  return (
    <div className="mx-auto w-full max-w-[668px] space-y-4">
      <div className="flex items-start justify-between gap-4">
        <h1 className="text-[1.5rem] leading-[1.25] font-normal tracking-[-0.02em] text-balance text-zinc-400 [&_b]:font-medium [&_b]:text-white">
          <b>Sebastian Selling</b>, designer and builder from the cold north 🇸🇪
        </h1>
        <div className="flex shrink-0 items-center gap-3.5 pt-1.5 text-zinc-400">
          <a
            href="https://x.com/houseofselling"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="X (@houseofselling)"
            data-cuelume-hover="tick"
            className="transition-colors hover:text-white"
          >
            <svg
              viewBox="0 0 24 24"
              className="size-3.5 fill-current"
              aria-hidden="true"
            >
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
          </a>
          <a
            href="https://www.linkedin.com/in/sebastianselling/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="LinkedIn"
            data-cuelume-hover="tick"
            className="transition-colors hover:text-white"
          >
            <svg
              viewBox="0 0 24 24"
              className="size-3.5 fill-current"
              aria-hidden="true"
            >
              <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
            </svg>
          </a>
          <a
            href="https://www.cosmos.so/houseofselling"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Cosmos (@houseofselling)"
            data-cuelume-hover="tick"
            className="transition-colors hover:text-white"
          >
            <svg
              viewBox="0 0 24 24"
              className="size-3.5 fill-current"
              aria-hidden="true"
            >
              <circle cx="12" cy="4.8" r="2.35" />
              <circle cx="18.24" cy="8.4" r="2.35" />
              <circle cx="18.24" cy="15.6" r="2.35" />
              <circle cx="12" cy="19.2" r="2.35" />
              <circle cx="5.76" cy="15.6" r="2.35" />
              <circle cx="5.76" cy="8.4" r="2.35" />
            </svg>
          </a>
          <a
            href="mailto:houseofselling@proton.me"
            aria-label="Email (houseofselling@proton.me)"
            data-cuelume-hover="tick"
            className="transition-colors hover:text-white"
          >
            <Mail className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          </a>
        </div>
      </div>
      <p className="w-full text-[1rem] leading-[1.6] font-normal text-pretty text-zinc-400 lg:text-[1.125rem] [&_b]:font-semibold [&_b]:text-white">
        Deep in the weeds of AI native workflows shipping across field services
        <br />
        and the unsexy traditional industries
      </p>
      <div className="flex flex-wrap items-center gap-y-2 pt-1 text-xs">
        {PROJECT_PILLS.map((pill) => (
          <LinkPreview
            key={pill.label}
            url={pill.url}
            avatar={pill.avatar}
            logoSrc={pill.logoSrc}
            logoClassName={pill.logoClassName}
            dotted={pill.dotted}
            external
            className="mx-0 mr-2"
          >
            {pill.label}
          </LinkPreview>
        ))}
      </div>
      <div className="pt-2">
        <Link
          href="/artifacts/makings-of-ispect"
          data-cuelume-hover="tick"
          className="group inline-flex max-w-full items-center gap-2 text-[13px] leading-snug text-zinc-400 no-underline transition-colors hover:text-white"
        >
          <span
            className="size-1.5 shrink-0 rounded-full bg-emerald-400"
            aria-hidden="true"
          />
          <span className="font-medium text-zinc-200 transition-colors group-hover:text-white">
            The makings of iSpect
          </span>
          <span className="hidden text-zinc-600 sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="hidden truncate text-zinc-500 transition-colors group-hover:text-zinc-300 sm:inline">
            1.24M building defects onto one stack
          </span>
          <ArrowUpRight
            className="size-3.5 shrink-0 text-zinc-500 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0"
            aria-hidden="true"
          />
        </Link>
      </div>
    </div>
  )
}

/** Subpages: back home — chrome border + cuelume tick, no frost. */
export function SubpageBackNav({ className }: { className?: string }) {
  return (
    <HeroNavShell className={className}>
      <ChromePillLink href="/" data-cuelume-hover="tick" className={className}>
        <ArrowLeft className="size-4 shrink-0" strokeWidth={2} aria-hidden />
        <span>Home</span>
      </ChromePillLink>
    </HeroNavShell>
  )
}

/** Renders back nav on every route except `/`. */
export function SubpageBioNavGate() {
  const pathname = usePathname()
  if (pathname === '/' || pathname === '/galaxy') return null

  return (
    <div className="mx-auto w-full max-w-5xl pt-2 pb-10 sm:pt-4 sm:pb-12">
      <SubpageBackNav />
    </div>
  )
}
