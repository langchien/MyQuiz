'use client'

import * as React from 'react'
import { FilterXIcon, HashIcon, SearchIcon, TagIcon, XIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Field, FieldTitle } from '@/components/ui/field'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { FolderTreeNode } from '@/features/folders/schemas'
import { flattenFolderOptions } from '@/features/folders/tree'
import type { TagMatchMode } from '@/features/search/schemas'
import { normalizeForSearch } from '@/features/search/search-filter'
import type { SidebarTagItem } from '@/features/tags/schemas'
import type { MistakeFilter, MistakeSortDirection, MistakeSortField } from '../schemas'

const ALL_FOLDERS_VALUE = '__all__'

type SortPresetValue = `${MistakeSortField}:${MistakeSortDirection}`

const SORT_PRESET_ITEMS: ReadonlyArray<{ value: SortPresetValue; label: string }> = [
  { value: 'lastWrongAt:desc', label: 'Mới sai gần nhất' },
  { value: 'lastWrongAt:asc', label: 'Sai lâu nhất' },
  { value: 'wrongCount:desc', label: 'Sai nhiều lần nhất' },
  { value: 'wrongCount:asc', label: 'Sai ít lần nhất' },
  { value: 'quizSetTitle:asc', label: 'Theo tên bộ đề (A–Z)' },
  { value: 'quizSetTitle:desc', label: 'Theo tên bộ đề (Z–A)' },
]

export interface MistakesFilterBarProps {
  folderTree: readonly FolderTreeNode[]
  tags: readonly SidebarTagItem[]
  filter: MistakeFilter
  sortField: MistakeSortField
  sortDirection: MistakeSortDirection
  onFilterChange: (next: MistakeFilter) => void
  onSortChange: (field: MistakeSortField, direction: MistakeSortDirection) => void
  onResetFilters: () => void
}

export function MistakesFilterBar({
  folderTree,
  tags,
  filter,
  sortField,
  sortDirection,
  onFilterChange,
  onSortChange,
  onResetFilters,
}: MistakesFilterBarProps) {
  const [tagSearch, setTagSearch] = React.useState('')
  const matchModeLabelId = React.useId()

  const folderItems = React.useMemo(
    () => [
      { value: ALL_FOLDERS_VALUE, label: 'Mọi thư mục' },
      ...flattenFolderOptions(folderTree).map((option) => ({
        value: option.id,
        label: option.pathLabel,
      })),
    ],
    [folderTree],
  )

  const selectedTagSet = React.useMemo(() => new Set(filter.tagIds), [filter.tagIds])

  const selectedTags = React.useMemo(
    () => tags.filter((tag) => selectedTagSet.has(tag.id)),
    [tags, selectedTagSet],
  )

  const visibleTags = React.useMemo(() => {
    const needle = normalizeForSearch(tagSearch).replace(/^#+/, '').trim()
    if (!needle) return tags
    return tags.filter((tag) => normalizeForSearch(tag.name).includes(needle))
  }, [tags, tagSearch])

  const hasActiveFilter = Boolean(
    filter.folderId !== null || filter.tagIds.length > 0 || filter.query.trim().length > 0,
  )

  const currentSortValue: SortPresetValue = `${sortField}:${sortDirection}`

  const toggleTag = (tagId: string) => {
    if (selectedTagSet.has(tagId)) {
      onFilterChange({
        ...filter,
        tagIds: filter.tagIds.filter((id) => id !== tagId),
      })
    } else {
      onFilterChange({
        ...filter,
        tagIds: [...filter.tagIds, tagId],
      })
    }
  }

  return (
    <Card size="sm">
      <CardContent className="flex flex-col gap-3">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <InputGroup>
              <InputGroupAddon align="inline-start">
                <SearchIcon aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                type="search"
                value={filter.query}
                onChange={(event) => onFilterChange({ ...filter, query: event.target.value })}
                placeholder="Tìm câu hỏi, bộ đề, thư mục, #tag…"
                aria-label="Tìm kiếm trong Kho câu sai"
                autoComplete="off"
              />
              {filter.query.length > 0 ? (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    type="button"
                    size="icon-xs"
                    aria-label="Xóa từ khóa tìm kiếm"
                    onClick={() => onFilterChange({ ...filter, query: '' })}
                  >
                    <XIcon aria-hidden="true" />
                  </InputGroupButton>
                </InputGroupAddon>
              ) : null}
            </InputGroup>
          </div>

          <div className="md:col-span-3">
            <Select
              items={folderItems}
              value={filter.folderId ?? ALL_FOLDERS_VALUE}
              onValueChange={(value) =>
                onFilterChange({
                  ...filter,
                  folderId: !value || value === ALL_FOLDERS_VALUE ? null : value,
                })
              }
            >
              <SelectTrigger className="w-full" aria-label="Lọc theo thư mục">
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                <SelectGroup>
                  {folderItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full justify-between font-normal"
                  />
                }
              >
                <span className="flex items-center gap-1.5 truncate">
                  <TagIcon className="text-muted-foreground shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {filter.tagIds.length > 0 ? `Tag (${filter.tagIds.length})` : 'Lọc theo Tag'}
                  </span>
                </span>
                {filter.tagIds.length > 1 ? (
                  <Badge variant="secondary" className="px-1.5 text-[10px]">
                    {filter.tagMatchMode === 'all' ? 'AND' : 'OR'}
                  </Badge>
                ) : null}
              </PopoverTrigger>
              <PopoverContent className="w-80 gap-3 p-3" align="start">
                <PopoverHeader className="flex-row items-center justify-between gap-2">
                  <PopoverTitle className="text-sm font-medium">Lọc theo Tag</PopoverTitle>
                  {filter.tagIds.length > 0 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => onFilterChange({ ...filter, tagIds: [] })}
                    >
                      Bỏ chọn
                    </Button>
                  ) : null}
                </PopoverHeader>

                {tags.length === 0 ? (
                  <p className="text-muted-foreground text-xs">
                    Chưa có Tag nào. Tạo Tag ở thanh bên để lọc chéo câu sai.
                  </p>
                ) : (
                  <>
                    <Command shouldFilter={false} className="bg-transparent p-0">
                      <CommandInput
                        value={tagSearch}
                        onValueChange={setTagSearch}
                        placeholder="Tìm nhanh Tag…"
                        aria-label="Tìm nhanh Tag"
                      />
                      <CommandList className="mt-2 max-h-48">
                        {visibleTags.length === 0 ? (
                          <CommandEmpty className="text-muted-foreground py-3 text-xs">
                            Không tìm thấy Tag phù hợp.
                          </CommandEmpty>
                        ) : (
                          <CommandGroup className="p-0">
                            {visibleTags.map((tag) => {
                              const isSelected = selectedTagSet.has(tag.id)
                              return (
                                <CommandItem
                                  key={tag.id}
                                  value={tag.id}
                                  onSelect={() => toggleTag(tag.id)}
                                  className="justify-between"
                                >
                                  <span className="flex min-w-0 items-center gap-2">
                                    <Checkbox checked={isSelected} className="pointer-events-none" />
                                    <HashIcon
                                      className="text-muted-foreground shrink-0"
                                      aria-hidden="true"
                                    />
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

                    {filter.tagIds.length >= 2 ? (
                      <>
                        <Separator />
                        <Field className="gap-1.5">
                          <FieldTitle id={matchModeLabelId} className="text-muted-foreground text-xs font-normal">
                            Cách ghép nhiều Tag
                          </FieldTitle>
                          <ToggleGroup
                            value={[filter.tagMatchMode]}
                            onValueChange={(values) => {
                              const next = values[0] as TagMatchMode | undefined
                              if (next) onFilterChange({ ...filter, tagMatchMode: next })
                            }}
                            variant="outline"
                            size="sm"
                            aria-labelledby={matchModeLabelId}
                          >
                            <ToggleGroupItem value="any">Bất kỳ (OR)</ToggleGroupItem>
                            <ToggleGroupItem value="all">Tất cả (AND)</ToggleGroupItem>
                          </ToggleGroup>
                        </Field>
                      </>
                    ) : null}
                  </>
                )}
              </PopoverContent>
            </Popover>
          </div>

          <div className="md:col-span-3">
            <Select
              items={SORT_PRESET_ITEMS}
              value={currentSortValue}
              onValueChange={(value) => {
                if (!value) return
                const [field, dir] = value.split(':') as [MistakeSortField, MistakeSortDirection]
                if (
                  (field === 'lastWrongAt' || field === 'wrongCount' || field === 'quizSetTitle') &&
                  (dir === 'asc' || dir === 'desc')
                ) {
                  onSortChange(field, dir)
                }
              }}
            >
              <SelectTrigger className="w-full" aria-label="Sắp xếp danh sách câu sai">
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                <SelectGroup>
                  {SORT_PRESET_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </div>

        {hasActiveFilter ? (
          <div className="flex flex-wrap items-center gap-2">
            {selectedTags.map((tag) => (
              <Badge key={tag.id} variant="secondary" className="pr-1">
                <span>#{tag.name}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Bỏ lọc Tag ${tag.name}`}
                  onClick={() => toggleTag(tag.id)}
                >
                  <XIcon aria-hidden="true" />
                </Button>
              </Badge>
            ))}

            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={onResetFilters}
              className="text-muted-foreground hover:text-foreground ml-auto"
            >
              <FilterXIcon data-icon="inline-start" aria-hidden="true" />
              Xóa bộ lọc
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
