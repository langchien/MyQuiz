'use client'

import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { TagSummary } from '../schemas'

export interface TagBadgeListProps {
  tags: readonly TagSummary[]
  maxVisible?: number
  activeTagId?: string
  className?: string
  onTagClick?: () => void
}

export function TagBadgeList({
  tags,
  maxVisible,
  activeTagId,
  className,
  onTagClick,
}: TagBadgeListProps) {
  if (tags.length === 0) {
    return null
  }

  const limit = maxVisible && maxVisible > 0 ? maxVisible : tags.length
  const visibleTags = tags.slice(0, limit)
  const hiddenTags = tags.slice(limit)

  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {visibleTags.map((tag) => {
        const isActive = activeTagId === tag.id
        return (
          <Link
            key={tag.id}
            href={`/tags/${tag.id}`}
            onClick={onTagClick}
            title={`Lọc bộ đề theo #${tag.name}`}
            className="focus-visible:ring-ring inline-flex rounded-2xl outline-none focus-visible:ring-2"
          >
            <Badge
              variant={isActive ? 'brand' : 'outline'}
              className={cn(
                'max-w-44 cursor-pointer transition-colors',
                !isActive && 'hover:border-brand-border hover:bg-brand-soft hover:text-brand',
              )}
            >
              <span className={cn(!isActive && 'text-note')} aria-hidden="true">
                #
              </span>
              <span className="truncate">{tag.name}</span>
            </Badge>
          </Link>
        )
      })}

      {hiddenTags.length > 0 ? (
        <Badge
          variant="outline"
          title={hiddenTags.map((t) => `#${t.name}`).join(', ')}
          className="text-muted-foreground tabular-nums"
        >
          +{hiddenTags.length}
        </Badge>
      ) : null}
    </div>
  )
}
