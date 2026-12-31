'use client'

import * as React from 'react'
import { HashIcon, PlusIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { FieldError } from '@/components/ui/field'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover'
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

      <PopoverContent align={align} className="w-76 gap-2.5 rounded-2xl p-3">
        <PopoverHeader className="flex-row items-center justify-between gap-2">
          <PopoverTitle className="text-xs font-medium">Chọn nhiều Tag</PopoverTitle>
          <PopoverDescription
            className={cn('text-xs tabular-nums', isAtLimit && 'text-warning font-medium')}
          >
            {totalSelectedCount} / {maxTags}
          </PopoverDescription>
        </PopoverHeader>

        <Command shouldFilter={false} className="bg-transparent p-0">
          <CommandInput
            value={query}
            onValueChange={setQuery}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && canCreateNewFromQuery) {
                event.preventDefault()
                handleCreate()
              }
            }}
            placeholder="Tìm hoặc tạo Tag mới..."
            aria-label="Tìm hoặc nhập tên Tag mới"
            maxLength={TAG_NAME_MAX_LENGTH + 10}
            autoFocus
          />

          {validatedQuery && !validatedQuery.ok ? (
            <FieldError className="px-1 pt-2 text-xs">{validatedQuery.error}</FieldError>
          ) : null}

          {canCreateNewFromQuery && validatedQuery?.ok ? (
            <div className="px-1 pt-2">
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
            </div>
          ) : null}

          <Separator className="my-2" />

          <CommandList className="max-h-56">
            {filteredPendingEntries.length === 0 && filteredExistingTags.length === 0 ? (
              <CommandEmpty className="text-muted-foreground py-4 text-xs">
                {sanitizedQuery.length > 0
                  ? 'Không tìm thấy Tag khớp. Nhấn nút phía trên để tạo Tag mới.'
                  : 'Chưa có Tag nào. Gõ tên vào ô phía trên để tạo ngay.'}
              </CommandEmpty>
            ) : (
              <CommandGroup className="p-0">
                {filteredPendingEntries.map((entry) => (
                  <CommandItem
                    key={`pending-${entry.normalizedName}`}
                    value={`pending-${entry.normalizedName}`}
                    disabled={disabled}
                    onSelect={() => onRemovePendingName?.(entry.normalizedName)}
                    className="justify-between"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Checkbox checked disabled={disabled} className="pointer-events-none" />
                      <span className="truncate">#{entry.name}</span>
                    </span>
                    <Badge variant="outline" className="h-4 shrink-0 px-1.5 text-[10px]">
                      mới
                    </Badge>
                  </CommandItem>
                ))}

                {filteredExistingTags.map((tag) => {
                  const isSelected = selectedIdSet.has(tag.id)
                  const isRowBusy = busyTagId === tag.id
                  const isRowDisabled = disabled || isRowBusy || (!isSelected && isAtLimit)

                  return (
                    <CommandItem
                      key={tag.id}
                      value={tag.id}
                      disabled={isRowDisabled}
                      onSelect={() => {
                        if (!isRowDisabled) {
                          onToggleExistingTag(tag, !isSelected)
                        }
                      }}
                      className="justify-between"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        {isRowBusy ? (
                          <Spinner />
                        ) : (
                          <Checkbox
                            checked={isSelected}
                            disabled={isRowDisabled}
                            className="pointer-events-none"
                          />
                        )}
                        <HashIcon className="text-muted-foreground shrink-0" aria-hidden="true" />
                        <span className="truncate">{tag.name}</span>
                      </span>
                      <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                        {tag.quizSetCount}
                      </span>
                    </CommandItem>
                  )
                })}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
