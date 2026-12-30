'use client'

import { XIcon } from 'lucide-react'
import * as React from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
  const [query, setQuery] = React.useState('')
  const selectedSet = React.useMemo(() => new Set(selectedIds), [selectedIds])

  const visibleTags = React.useMemo(() => {
    const needle = normalizeForSearch(query).replace(/^#+/, '').trim()
    if (!needle) return tags
    return tags.filter((tag) => normalizeForSearch(tag.name).includes(needle))
  }, [tags, query])

  const toggleTag = (tagId: string) => {
    if (selectedSet.has(tagId)) {
      onChange(selectedIds.filter((item) => item !== tagId))
    } else {
      onChange([...selectedIds, tagId])
    }
  }

  if (tags.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        Chưa có Tag nào. Hãy tạo Tag ở thanh bên rồi quay lại đây để lọc theo Tag.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Input
          id={id}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Lọc nhanh danh sách Tag…"
          autoComplete="off"
        />
        {selectedIds.length > 0 ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange([])}>
            <XIcon data-icon="inline-start" aria-hidden="true" />
            Bỏ chọn ({selectedIds.length})
          </Button>
        ) : null}
      </div>

      <div className="flex max-h-44 flex-wrap gap-1.5 overflow-y-auto" role="group">
        {visibleTags.length === 0 ? (
          <span className="text-muted-foreground text-sm">Không có Tag nào khớp.</span>
        ) : (
          visibleTags.map((tag) => {
            const isSelected = selectedSet.has(tag.id)
            return (
              <Button
                key={tag.id}
                type="button"
                size="xs"
                variant={isSelected ? 'default' : 'outline'}
                aria-pressed={isSelected}
                onClick={() => toggleTag(tag.id)}
              >
                #{tag.name}
                <Badge
                  variant={isSelected ? 'outline' : 'secondary'}
                  className="px-1.5 tabular-nums"
                >
                  {tag.quizSetCount}
                </Badge>
              </Button>
            )
          })
        )}
      </div>
    </div>
  )
}
