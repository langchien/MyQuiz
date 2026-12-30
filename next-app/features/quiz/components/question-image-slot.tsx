'use client'

import { ImageOffIcon } from 'lucide-react'
import { useState } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { cn } from '@/lib/utils'

export interface QuestionImageSlotProps {
  src: string | null
  alt: string
  caption?: string
  className?: string
}

export function QuestionImageSlot({ src, alt, caption, className }: QuestionImageSlotProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  if (!src) {
    return null
  }

  if (failedSrc === src) {
    return (
      <Alert className={cn('border-border bg-muted/30', className)}>
        <ImageOffIcon className="text-muted-foreground" />
        <AlertTitle>Không thể tải hình ảnh</AlertTitle>
        <AlertDescription className="min-w-0 truncate font-mono text-xs">{src}</AlertDescription>
      </Alert>
    )
  }

  return (
    <figure className={cn('border-border bg-muted/20 rounded-xl border p-2', className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        className="mx-auto max-h-72 w-auto rounded-lg object-contain"
        onError={() => setFailedSrc(src)}
      />
      {caption ? (
        <figcaption className="text-muted-foreground mt-2 text-center text-xs">
          {caption}
        </figcaption>
      ) : null}
    </figure>
  )
}
