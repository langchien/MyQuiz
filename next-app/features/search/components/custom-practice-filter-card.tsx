'use client'

import * as React from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldTitle } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { FolderTreeNode } from '@/features/folders/schemas'
import { flattenFolderOptions } from '@/features/folders/tree'
import type { SidebarTagItem } from '@/features/tags/schemas'
import type { CustomPracticeFilter, TagMatchMode } from '../schemas'
import { CustomPracticeTagPicker } from './custom-practice-tag-picker'

const ALL_FOLDERS_VALUE = '__all__'

export interface CustomPracticeFilterCardProps {
  tree: readonly FolderTreeNode[]
  tags: readonly SidebarTagItem[]
  filter: CustomPracticeFilter
  onFilterChange: (next: CustomPracticeFilter) => void
}

export function CustomPracticeFilterCard({
  tree,
  tags,
  filter,
  onFilterChange,
}: CustomPracticeFilterCardProps) {
  const folderSelectId = React.useId()
  const tagFilterId = React.useId()
  const matchModeLabelId = React.useId()

  const folderItems = React.useMemo(
    () => [
      { value: ALL_FOLDERS_VALUE, label: 'Toàn bộ kho đề (mọi thư mục)' },
      ...flattenFolderOptions(tree).map((option) => ({
        value: option.id,
        label: option.pathLabel,
      })),
    ],
    [tree],
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Phạm vi nguồn câu hỏi</CardTitle>
        <CardDescription>
          Chọn thư mục (tự gồm mọi thư mục con), Tag hoặc kết hợp cả hai. Khi kết hợp, bộ đề phải
          thỏa cả hai điều kiện.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor={folderSelectId}>Thư mục</FieldLabel>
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
              <SelectTrigger id={folderSelectId} className="w-full">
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
            <FieldDescription>
              Chọn một thư mục cha để gom toàn bộ bộ đề trong mọi thư mục con bên trong.
            </FieldDescription>
          </Field>

          <Field>
            <FieldLabel htmlFor={tagFilterId}>Tag</FieldLabel>
            <CustomPracticeTagPicker
              id={tagFilterId}
              tags={tags}
              selectedIds={filter.tagIds}
              onChange={(tagIds) => onFilterChange({ ...filter, tagIds })}
            />
          </Field>

          <Field data-disabled={filter.tagIds.length < 2}>
            <FieldTitle id={matchModeLabelId}>Cách ghép nhiều Tag</FieldTitle>
            <ToggleGroup
              value={[filter.tagMatchMode]}
              onValueChange={(values) => {
                const next = values[0] as TagMatchMode | undefined
                if (next) onFilterChange({ ...filter, tagMatchMode: next })
              }}
              disabled={filter.tagIds.length < 2}
              variant="outline"
              size="sm"
              aria-labelledby={matchModeLabelId}
            >
              <ToggleGroupItem value="any">Khớp bất kỳ Tag nào (OR)</ToggleGroupItem>
              <ToggleGroupItem value="all">Chứa tất cả Tag (AND)</ToggleGroupItem>
            </ToggleGroup>
            <FieldDescription>
              {filter.tagIds.length < 2
                ? 'Chỉ áp dụng khi chọn từ 2 Tag trở lên.'
                : filter.tagMatchMode === 'all'
                  ? 'Chỉ lấy bộ đề mang đầy đủ mọi Tag đã chọn.'
                  : 'Lấy bộ đề mang ít nhất một trong các Tag đã chọn.'}
            </FieldDescription>
          </Field>
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
