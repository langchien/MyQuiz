'use client'

import { HashIcon, TagIcon, XIcon } from 'lucide-react'
import * as React from 'react'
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
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import type { SidebarTagItem } from '@/features/tags/schemas'
import { normalizeForSearch } from '../search-filter'

export interface CustomPracticeTagPickerProps {
  id: string
  tags: readonly SidebarTagItem[]
  selectedIds: readonly string[]
  onChange: (tagIds: string[]) => void
}

export function CustomPracticeTagPicker({
  id,
  tags,
  selectedIds,
  onChange,
}: CustomPracticeTagPickerProps) {
  const anchorRef = useComboboxAnchor()
  const [query, setQuery] = React.useState('')

  const selectedSet = React.useMemo(() => new Set(selectedIds), [selectedIds])
  const selectedTags = React.useMemo(
    () => tags.filter((tag) => selectedSet.has(tag.id)),
    [tags, selectedSet],
  )

  const filteredTags = React.useMemo(() => {
    const needle = normalizeForSearch(query).replace(/^#+/, '').trim()
    if (!needle) return tags
    return tags.filter((tag) => normalizeForSearch(tag.name).includes(needle))
  }, [tags, query])

  if (tags.length === 0) {
    return (
      <Empty className="border-border border p-6">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <TagIcon aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle className="text-sm">Chưa có Tag nào</EmptyTitle>
          <EmptyDescription className="text-xs">
            Hãy tạo Tag ở thanh bên rồi quay lại đây để lọc theo Tag.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <Combobox<SidebarTagItem, true>
            multiple
            items={tags}
            filteredItems={filteredTags}
            value={selectedTags}
            onValueChange={(nextTags) => onChange(nextTags.map((tag) => tag.id))}
            inputValue={query}
            onInputValueChange={(nextValue) => setQuery(nextValue)}
            itemToStringLabel={(tag) => tag.name}
            itemToStringValue={(tag) => tag.id}
            isItemEqualToValue={(a, b) => a.id === b.id}
          >
            <ComboboxChips ref={anchorRef} className="min-h-10 rounded-xl border border-input bg-background/50 p-2">
              <ComboboxValue>
                {(values: SidebarTagItem[]) => (
                  <>
                    {values.map((tag) => (
                      <ComboboxChip key={tag.id} className="max-w-48">
                        <span className="truncate">#{tag.name}</span>
                      </ComboboxChip>
                    ))}
                    <ComboboxChipsInput
                      id={id}
                      placeholder={
                        values.length === 0 ? 'Tìm và chọn nhiều Tag…' : 'Thêm Tag lọc…'
                      }
                      autoComplete="off"
                    />
                  </>
                )}
              </ComboboxValue>
            </ComboboxChips>

            <ComboboxContent anchor={anchorRef} className="p-1.5">
              <ComboboxEmpty className="py-3 text-xs">Không có Tag nào khớp.</ComboboxEmpty>
              <ComboboxList>
                {(tag: SidebarTagItem) => (
                  <ComboboxItem key={tag.id} value={tag} className="justify-between">
                    <span className="flex min-w-0 items-center gap-2">
                      <HashIcon className="text-muted-foreground shrink-0" aria-hidden="true" />
                      <span className="truncate">{tag.name}</span>
                    </span>
                    <span className="text-muted-foreground mr-5 shrink-0 text-xs tabular-nums">
                      {tag.quizSetCount}
                    </span>
                  </ComboboxItem>
                )}
              </ComboboxList>
            </ComboboxContent>
          </Combobox>
        </div>

        {selectedIds.length > 0 ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onChange([])}
            className="shrink-0"
          >
            <XIcon data-icon="inline-start" aria-hidden="true" />
            Bỏ chọn ({selectedIds.length})
          </Button>
        ) : null}
      </div>
    </div>
  )
}
