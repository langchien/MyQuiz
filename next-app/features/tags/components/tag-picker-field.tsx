'use client'

import * as React from 'react'
import { XIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { MAX_TAGS_PER_QUIZ_SET, compareTags, normalizeTagNameForCompare } from '@/lib/tag-utils'
import type { SidebarTagItem } from '../schemas'
import { TagPickerPopover } from './tag-picker-popover'

export interface TagPickerFieldProps {
  availableTags: readonly SidebarTagItem[]
  selectedTagIds: readonly string[]
  pendingNewTagNames: readonly string[]
  onSelectedTagIdsChange: (nextIds: string[]) => void
  onPendingNewTagNamesChange: (nextNames: string[]) => void
  disabled?: boolean
}

export function TagPickerField({
  availableTags,
  selectedTagIds,
  pendingNewTagNames,
  onSelectedTagIdsChange,
  onPendingNewTagNamesChange,
  disabled = false,
}: TagPickerFieldProps) {
  const selectedExistingTags = React.useMemo(() => {
    const idSet = new Set(selectedTagIds)
    return availableTags.filter((tag) => idSet.has(tag.id)).sort(compareTags)
  }, [availableTags, selectedTagIds])

  const totalCount = selectedExistingTags.length + pendingNewTagNames.length

  const handleToggleExisting = (tag: SidebarTagItem, nextSelected: boolean) => {
    if (nextSelected) {
      if (selectedTagIds.includes(tag.id) || totalCount >= MAX_TAGS_PER_QUIZ_SET) {
        return
      }
      onSelectedTagIdsChange([...selectedTagIds, tag.id])
    } else {
      onSelectedTagIdsChange(selectedTagIds.filter((id) => id !== tag.id))
    }
  }

  const handleCreatePending = (name: string) => {
    if (totalCount >= MAX_TAGS_PER_QUIZ_SET) {
      return
    }
    const targetNorm = normalizeTagNameForCompare(name)
    const matchedExisting = availableTags.find((tag) => tag.normalizedName === targetNorm)
    if (matchedExisting) {
      if (!selectedTagIds.includes(matchedExisting.id)) {
        onSelectedTagIdsChange([...selectedTagIds, matchedExisting.id])
      }
      return
    }

    const alreadyPending = pendingNewTagNames.some(
      (item) => normalizeTagNameForCompare(item) === targetNorm,
    )
    if (!alreadyPending) {
      onPendingNewTagNamesChange([...pendingNewTagNames, name])
    }
  }

  const handleRemovePending = (normalizedName: string) => {
    onPendingNewTagNamesChange(
      pendingNewTagNames.filter((item) => normalizeTagNameForCompare(item) !== normalizedName),
    )
  }

  return (
    <div className="border-input bg-background/50 flex flex-wrap items-center gap-1.5 rounded-xl border p-2.5">
      {selectedExistingTags.map((tag) => (
        <div
          key={tag.id}
          className="bg-secondary text-secondary-foreground inline-flex h-6 max-w-48 items-center gap-0.5 rounded-2xl pr-1 pl-2.5 text-xs font-medium"
        >
          <span className="truncate">#{tag.name}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className="size-4 shrink-0 rounded-full"
            aria-label={`Bỏ chọn Tag #${tag.name}`}
            disabled={disabled}
            onClick={() => handleToggleExisting(tag, false)}
          >
            <XIcon className="size-3" aria-hidden="true" />
          </Button>
        </div>
      ))}

      {pendingNewTagNames.map((name) => {
        const normalized = normalizeTagNameForCompare(name)
        return (
          <div
            key={`pending-${normalized}`}
            className="border-border bg-background text-foreground inline-flex h-6 max-w-56 items-center gap-1 rounded-2xl border border-dashed pr-1 pl-2.5 text-xs font-medium"
          >
            <span className="truncate">#{name}</span>
            <Badge variant="outline" className="h-4 px-1 text-[10px]">
              mới
            </Badge>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="size-4 shrink-0 rounded-full"
              aria-label={`Bỏ Tag mới #${name}`}
              disabled={disabled}
              onClick={() => handleRemovePending(normalized)}
            >
              <XIcon className="size-3" aria-hidden="true" />
            </Button>
          </div>
        )
      })}

      <TagPickerPopover
        availableTags={availableTags}
        selectedTagIds={selectedTagIds}
        pendingNewTagNames={pendingNewTagNames}
        disabled={disabled}
        triggerLabel={totalCount === 0 ? 'Chọn hoặc tạo Tag' : 'Thêm Tag'}
        onToggleExistingTag={handleToggleExisting}
        onCreateTagName={handleCreatePending}
        onRemovePendingName={handleRemovePending}
      />
    </div>
  )
}
