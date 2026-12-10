import type { GlassAvatarVariant } from '@/components/GlassAvatar'
import { mediaUrl } from '@/lib/media-url'

export interface ProjectPill {
  url?: string
  avatar: GlassAvatarVariant
  label: string
  logoSrc?: string
  logoClassName?: string
  dotted?: boolean
}

export const PROJECT_PILLS: readonly ProjectPill[] = [
  {
    url: 'https://ispect.se',
    avatar: 'sky',
    label: 'ispect.se',
    logoSrc: '/images/ispect-icon-iteration4.jpg',
    logoClassName: 'scale-[1.45]',
  },
  {
    url: 'https://www.besiktningsman.se',
    avatar: 'bm',
    label: 'besiktningsman.se',
    logoSrc: mediaUrl('bundled/craft/bm-logo.jpg'),
  },
  {
    url: 'https://icontrolapp.se',
    avatar: 'about',
    label: 'icontrolapp.se',
    logoSrc: '/images/icontrol.png',
    logoClassName: 'scale-[1.45]',
  },
  {
    avatar: 'silver',
    label: 'industrial service startup TBA',
    dotted: true,
  },
]
