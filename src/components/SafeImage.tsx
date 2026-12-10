'use client'

import Image, { ImageProps } from 'next/image'

export function SafeImage({ alt, ...props }: ImageProps) {
  return <Image alt={alt} {...props} suppressHydrationWarning />
}
