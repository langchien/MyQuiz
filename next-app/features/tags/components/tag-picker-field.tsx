'use client'

import * as React from 'react'
import { HashIcon, PlusIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from '@/components/ui/combobox'
import { FieldError } from '@/components/ui/field'
import {
  MAX_TAGS_PER_QUIZ_SET,
  TAG_NAME_MAX_LENGTH,
  compareTags,
  normalizeTagNameForCompare,
  sanitizeTagName,
  validateTagName,
} from '@/lib/tag-utils'
import { cn } from '@/lib/utils'
import type { SidebarTagItem } from '../schemas'

export interface TagPickerFieldProps {
  availableTags: readonly SidebarTagItem[]
  selectedTagIds: readonly string[]
  pendingNewTagNames: readonly string[]
  onSelectedTagIdsChange: (nextIds: string[]) => void
  onPendingNewTagNamesChange: (nextNames: string[]) => void
  disabled?: boolean
}

type TagComboboxOption =
  | {
      key: string
      kind: 'existing'
      id: string
      name: string
      normalizedName: string
      quizSetCount: number
    }
  | {
      key: string
      kind: 'pending'
      name: string
      normalizedName: string
    }

export function TagPickerField({
  availableTags,
  selectedTagIds,
  pendingNewTagNames,
  onSelectedTagIdsChange,
  onPendingNewTagNamesChange,
  disabled = false,
}: TagPickerFieldProps) {
  const anchorRef = useComboboxAnchor()
  const [query, setQuery] = React.useState('')

  const existingOptions = React.useMemo<TagComboboxOption[]>(
    () =>
      [...availableTags].sort(compareTags).map((tag) => ({
        key: `existing:${tag.id}`,
        kind: 'existing' as const,
        id: tag.id,
        name: tag.name,
        normalizedName: tag.normalizedName,
        quizSetCount: tag.quizSetCount,
      })),
    [availableTags],
  )

  const pendingOptions = React.useMemo<TagComboboxOption[]>(
    () =>
      pendingNewTagNames.map((name) => {
        const normalizedName = normalizeTagNameForCompare(name)
        return {
          key: `pending:${normalizedName}`,
          kind: 'pending' as const,
          name,
          normalizedName,
        }
      }),
    [pendingNewTagNames],
  )

  const allOptions = React.useMemo<TagComboboxOption[]>(
    () => [...pendingOptions, ...existingOptions],
    [existingOptions, pendingOptions],
  )

  const selectedIdSet = React.useMemo(() => new Set(selectedTagIds), [selectedTagIds])

  const selectedOptions = React.useMemo<TagComboboxOption[]>(
    () => [
      ...existingOptions.filter((opt) => opt.kind === 'existing' && selectedIdSet.has(opt.id)),
      ...pendingOptions,
    ],
    [existingOptions, pendingOptions, selectedIdSet],
  )

  const existingNormalizedSet = React.useMemo(
    () => new Set(availableTags.map((tag) => tag.normalizedName)),
    [availableTags],
  )

  const pendingNormalizedSet = React.useMemo(
    () => new Set(pendingOptions.map((opt) => opt.normalizedName)),
    [pendingOptions],
  )

  const totalCount = selectedOptions.length
  const isAtLimit = totalCount >= MAX_TAGS_PER_QUIZ_SET

  const sanitizedQuery = sanitizeTagName(query)
  const normalizedQuery = normalizeTagNameForCompare(query)
  const validatedQuery = sanitizedQuery.length > 0 ? validateTagName(query) : null

  const filteredOptions = React.useMemo(() => {
    if (normalizedQuery.length === 0) {
      return allOptions
    }
    return allOptions.filter(
      (opt) =>
        opt.normalizedName.includes(normalizedQuery) ||
        opt.name.toLocaleLowerCase('vi').includes(normalizedQuery),
    )
  }, [allOptions, normalizedQuery])

  const canCreateNewFromQuery = Boolean(
    validatedQuery?.ok &&
    !existingNormalizedSet.has(validatedQuery.normalizedName) &&
    !pendingNormalizedSet.has(validatedQuery.normalizedName),
  )

  const handleValueChange = (nextValues: TagComboboxOption[]) => {
    if (disabled) return
    const capped = nextValues.slice(0, MAX_TAGS_PER_QUIZ_SET)
    const nextIds: string[] = []
    const nextPending: string[] = []
    for (const item of capped) {
      if (item.kind === 'existing') {
        nextIds.push(item.id)
      } else {
        nextPending.push(item.name)
      }
    }
    onSelectedTagIdsChange(nextIds)
    onPendingNewTagNamesChange(nextPending)
  }

  const handleCreatePending = () => {
    if (disabled || isAtLimit || !validatedQuery?.ok || !canCreateNewFromQuery) {
      return
    }
    onPendingNewTagNamesChange([...pendingNewTagNames, validatedQuery.name])
    setQuery('')
  }

  return (
    <Combobox<TagComboboxOption, true>
      multiple
      items={allOptions}
      filteredItems={filteredOptions}
      value={selectedOptions}
      onValueChange={handleValueChange}
      inputValue={query}
      onInputValueChange={(nextValue) => setQuery(nextValue)}
      itemToStringLabel={(item) => item.name}
      itemToStringValue={(item) => item.key}
      isItemEqualToValue={(a, b) => a.key === b.key}
      disabled={disabled}
    >
      <ComboboxChips ref={anchorRef} className="min-h-10 rounded-xl border border-input bg-background/50 p-2">
        <ComboboxValue>
          {(values: TagComboboxOption[]) => (
            <>
              {values.map((item) => (
                <ComboboxChip
                  key={item.key}
                  className={cn(
                    'max-w-52',
                    item.kind === 'pending' && 'border-border bg-background border border-dashed',
                  )}
                >
                  <span className="truncate">#{item.name}</span>
                  {item.kind === 'pending' ? (
                    <Badge variant="outline" className="h-4 px-1 text-[10px]">
                      mới
                    </Badge>
                  ) : null}
                </ComboboxChip>
              ))}
              <ComboboxChipsInput
                placeholder={
                  values.length === 0 ? 'Chọn hoặc gõ tên Tag mới...' : 'Tìm hoặc thêm Tag...'
                }
                disabled={disabled}
                maxLength={TAG_NAME_MAX_LENGTH + 10}
                aria-label="Tìm hoặc nhập tên Tag mới"
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && canCreateNewFromQuery) {
                    event.preventDefault()
                    handleCreatePending()
                  }
                }}
              />
            </>
          )}
        </ComboboxValue>
      </ComboboxChips>

      <ComboboxContent anchor={anchorRef} className="p-1.5">
        <div className="text-muted-foreground flex items-center justify-between px-2 py-1 text-xs">
          <span>Chọn nhiều Tag</span>
          <span className={cn('tabular-nums', isAtLimit && 'text-warning font-medium')}>
            {totalCount} / {MAX_TAGS_PER_QUIZ_SET}
          </span>
        </div>

        {validatedQuery && !validatedQuery.ok ? (
          <FieldError className="px-2 pb-1.5 text-xs">{validatedQuery.error}</FieldError>
        ) : null}

        {canCreateNewFromQuery && validatedQuery?.ok ? (
          <div className="px-1 pb-1.5">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="w-full justify-start"
              disabled={disabled || isAtLimit}
              onClick={handleCreatePending}
            >
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              <span className="truncate">
                Tạo &amp; gắn <span className="font-semibold">#{validatedQuery.name}</span>
              </span>
            </Button>
          </div>
        ) : null}

        <ComboboxEmpty className="py-3 text-xs">
          {sanitizedQuery.length > 0
            ? 'Không tìm thấy Tag khớp. Nhấn nút phía trên để tạo Tag mới.'
            : 'Chưa có Tag nào. Gõ tên vào ô để tạo ngay.'}
        </ComboboxEmpty>

        <ComboboxList>
          {(item: TagComboboxOption) => {
            const isSelected = selectedOptions.some((sel) => sel.key === item.key)
            const isItemDisabled = disabled || (!isSelected && isAtLimit)
            return (
              <ComboboxItem
                key={item.key}
                value={item}
                disabled={isItemDisabled}
                className="justify-between"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <HashIcon className="text-muted-foreground shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.name}</span>
                </span>
                {item.kind === 'pending' ? (
                  <Badge variant="outline" className="mr-5 h-4 shrink-0 px-1.5 text-[10px]">
                    mới
                  </Badge>
                ) : (
                  <span className="text-muted-foreground mr-5 shrink-0 text-xs tabular-nums">
                    {item.quizSetCount}
                  </span>
                )}
              </ComboboxItem>
            )
          }}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}
