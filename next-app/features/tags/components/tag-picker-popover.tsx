'use client'

import * as React from 'react'
import { HashIcon, PlusIcon, SearchIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import {
  MAX_TAGS_PER_QUIZ_SET,
  TAG_NAME_MAX_LENGTH,
  normalizeTagNameForCompare,
  sanitizeTagName,
  validateTagName,
} from '@/lib/tag-utils'
import { cn } from '@/lib/utils'
import type { SidebarTagItem } from '../schemas'

export interface TagPickerPopoverProps {
  availableTags: readonly SidebarTagItem[]
  selectedTagIds: readonly string[]
  pendingNewTagNames?: readonly string[]
  maxTags?: number
  disabled?: boolean
  busyTagId?: string | null
  isCreating?: boolean
  triggerLabel?: string
  triggerVariant?: React.ComponentProps<typeof Button>['variant']
  triggerSize?: React.ComponentProps<typeof Button>['size']
  align?: 'start' | 'center' | 'end'
  onToggleExistingTag: (tag: SidebarTagItem, nextSelected: boolean) => void
  onCreateTagName: (name: string) => void
  onRemovePendingName?: (normalizedName: string) => void
}

export function TagPickerPopover({
  availableTags,
  selectedTagIds,
  pendingNewTagNames = [],
  maxTags = MAX_TAGS_PER_QUIZ_SET,
  disabled = false,
  busyTagId = null,
  isCreating = false,
  triggerLabel = 'Gắn Tag',
  triggerVariant = 'outline',
  triggerSize = 'xs',
  align = 'start',
  onToggleExistingTag,
  onCreateTagName,
  onRemovePendingName,
}: TagPickerPopoverProps) {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const searchInputId = React.useId()

  const selectedIdSet = React.useMemo(() => new Set(selectedTagIds), [selectedTagIds])

  const normalizedPendingEntries = React.useMemo(
    () =>
      pendingNewTagNames.map((name) => ({
        name,
        normalizedName: normalizeTagNameForCompare(name),
      })),
    [pendingNewTagNames],
  )

  const pendingNormalizedSet = React.useMemo(
    () => new Set(normalizedPendingEntries.map((item) => item.normalizedName)),
    [normalizedPendingEntries],
  )

  const existingNormalizedSet = React.useMemo(
    () => new Set(availableTags.map((tag) => tag.normalizedName)),
    [availableTags],
  )

  const totalSelectedCount = selectedIdSet.size + normalizedPendingEntries.length
  const isAtLimit = totalSelectedCount >= maxTags

  const sanitizedQuery = sanitizeTagName(query)
  const normalizedQuery = normalizeTagNameForCompare(query)
  const validatedQuery = sanitizedQuery.length > 0 ? validateTagName(query) : null

  const filteredExistingTags = React.useMemo(() => {
    if (normalizedQuery.length === 0) {
      return availableTags
    }
    return availableTags.filter(
      (tag) =>
        tag.normalizedName.includes(normalizedQuery) ||
        tag.name.toLocaleLowerCase('vi').includes(normalizedQuery),
    )
  }, [availableTags, normalizedQuery])

  const filteredPendingEntries = React.useMemo(() => {
    if (normalizedQuery.length === 0) {
      return normalizedPendingEntries
    }
    return normalizedPendingEntries.filter((entry) =>
      entry.normalizedName.includes(normalizedQuery),
    )
  }, [normalizedPendingEntries, normalizedQuery])

  const canCreateNewFromQuery = Boolean(
    validatedQuery?.ok &&
    !existingNormalizedSet.has(validatedQuery.normalizedName) &&
    !pendingNormalizedSet.has(validatedQuery.normalizedName),
  )

  const handleCreate = () => {
    if (!validatedQuery?.ok || !canCreateNewFromQuery || isAtLimit || isCreating || disabled) {
      return
    }
    onCreateTagName(validatedQuery.name)
    setQuery('')
  }

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen)
        if (!nextOpen) {
          setQuery('')
        }
      }}
    >
      <PopoverTrigger
        render={
          <Button type="button" variant={triggerVariant} size={triggerSize} disabled={disabled} />
        }
      >
        <PlusIcon data-icon="inline-start" aria-hidden="true" />
        {triggerLabel}
      </PopoverTrigger>

      <PopoverContent align={align} className="w-76 gap-3 rounded-2xl p-3">
        <div className="flex flex-col gap-2">
          <div className="relative flex items-center">
            <SearchIcon
              className="text-muted-foreground pointer-events-none absolute left-2.5 size-3.5"
              aria-hidden="true"
            />
            <Input
              id={searchInputId}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  handleCreate()
                }
              }}
              placeholder="Tìm hoặc tạo Tag mới..."
              aria-label="Tìm hoặc nhập tên Tag mới"
              maxLength={TAG_NAME_MAX_LENGTH + 10}
              className="h-8 pl-8 text-xs"
              autoFocus
            />
          </div>

          <div className="text-muted-foreground flex items-center justify-between text-xs">
            <span>Chọn nhiều Tag cho bộ đề</span>
            <span className={cn('tabular-nums', isAtLimit && 'text-warning font-medium')}>
              {totalSelectedCount} / {maxTags}
            </span>
          </div>
        </div>

        {validatedQuery && !validatedQuery.ok ? (
          <p className="text-destructive text-xs">{validatedQuery.error}</p>
        ) : null}

        {canCreateNewFromQuery && validatedQuery?.ok ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="w-full justify-start"
            onClick={handleCreate}
            disabled={isAtLimit || isCreating || disabled}
          >
            {isCreating ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
            )}
            <span className="truncate">
              Tạo &amp; gắn <span className="font-semibold">#{validatedQuery.name}</span>
            </span>
          </Button>
        ) : null}

        <Separator />

        <div className="flex max-h-56 flex-col gap-1 overflow-y-auto pr-0.5">
          {filteredPendingEntries.map((entry) => (
            <label
              key={`pending-${entry.normalizedName}`}
              className="hover:bg-accent/70 flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors"
            >
              <span className="flex min-w-0 items-center gap-2">
                <Checkbox
                  checked
                  disabled={disabled}
                  onCheckedChange={() => onRemovePendingName?.(entry.normalizedName)}
                />
                <span className="truncate">#{entry.name}</span>
              </span>
              <span className="text-muted-foreground shrink-0 text-xs">mới</span>
            </label>
          ))}

          {filteredExistingTags.map((tag) => {
            const isSelected = selectedIdSet.has(tag.id)
            const isRowBusy = busyTagId === tag.id
            const isRowDisabled = disabled || isRowBusy || (!isSelected && isAtLimit)

            return (
              <label
                key={tag.id}
                className={cn(
                  'hover:bg-accent/70 flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors',
                  isRowDisabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  {isRowBusy ? (
                    <Spinner className="size-4 shrink-0" />
                  ) : (
                    <Checkbox
                      checked={isSelected}
                      disabled={isRowDisabled}
                      onCheckedChange={(checked) => {
                        onToggleExistingTag(tag, checked === true)
                      }}
                    />
                  )}
                  <HashIcon
                    className="text-muted-foreground size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">{tag.name}</span>
                </span>
                <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                  {tag.quizSetCount}
                </span>
              </label>
            )
          })}

          {filteredExistingTags.length === 0 && filteredPendingEntries.length === 0 ? (
            <p className="text-muted-foreground py-4 text-center text-xs">
              {sanitizedQuery.length > 0
                ? 'Không tìm thấy Tag khớp. Nhấn nút phía trên để tạo Tag mới.'
                : 'Chưa có Tag nào. Gõ tên vào ô phía trên để tạo ngay.'}
            </p>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  )
}
