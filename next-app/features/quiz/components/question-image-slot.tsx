'use client'

import { ZoomableImage, type ZoomableImageProps } from '@/components/zoomable-image'

export interface QuestionImageSlotProps {
  src: string | null
  alt: string
  title?: string
  caption?: string
  size?: ZoomableImageProps['size']
  className?: string
}

export function QuestionImageSlot({
  src,
  alt,
  title,
  caption,
  size = 'default',
  className,
}: QuestionImageSlotProps) {
  return (
    <ZoomableImage
      src={src}
      alt={alt}
      title={title}
      caption={caption}
      size={size}
      className={className}
    />
  )
}
