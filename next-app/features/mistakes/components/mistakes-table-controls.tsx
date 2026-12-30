'use client'

import {
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PlayIcon,
  RotateCcwIcon,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { MAX_SELECTED_PRACTICE_IDS, type MistakeStatus } from '../schemas'

const PAGE_SIZE_ITEMS = [
  { value: '10', label: '10 / trang' },
  { value: '20', label: '20 / trang' },
  { value: '50', label: '50 / trang' },
]

export interface MistakesBulkActionBarProps {
  status: MistakeStatus
  selectedIds: string[]
  selectedPractizableIds: string[]
  isBulkMutating: boolean
  onPracticeSelected: (questionIds: string[]) => void
  onBulkToggleStatus: (questionIds: string[]) => void
  onClearSelection: () => void
}

export function MistakesBulkActionBar({
  status,
  selectedIds,
  selectedPractizableIds,
  isBulkMutating,
  onPracticeSelected,
  onBulkToggleStatus,
  onClearSelection,
}: MistakesBulkActionBarProps) {
  const selectedCount = selectedIds.length
  if (selectedCount === 0) return null

  const exceedsSelectedPracticeCap = selectedPractizableIds.length > MAX_SELECTED_PRACTICE_IDS

  return (
    <div className="border-primary/25 bg-accent/60 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge variant="default" className="tabular-nums">
          Đã chọn {selectedCount} câu
        </Badge>
        {status === 'ACTIVE' && exceedsSelectedPracticeCap ? (
          <span className="text-muted-foreground text-xs">
            Chọn tay tối đa {MAX_SELECTED_PRACTICE_IDS} câu để ôn; muốn ôn nhiều hơn hãy dùng nút
            &ldquo;Ôn ngay câu đang lọc&rdquo;.
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {status === 'ACTIVE' ? (
          <Button
            type="button"
            size="sm"
            disabled={
              isBulkMutating || selectedPractizableIds.length === 0 || exceedsSelectedPracticeCap
            }
            onClick={() => onPracticeSelected(selectedPractizableIds)}
          >
            <PlayIcon data-icon="inline-start" aria-hidden="true" />
            Ôn {selectedPractizableIds.length} câu đã chọn
          </Button>
        ) : null}

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isBulkMutating}
          onClick={() => onBulkToggleStatus(selectedIds)}
        >
          {isBulkMutating ? (
            <Spinner data-icon="inline-start" />
          ) : status === 'ACTIVE' ? (
            <CheckCircle2Icon data-icon="inline-start" aria-hidden="true" />
          ) : (
            <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
          )}
          {status === 'ACTIVE'
            ? `Đánh dấu đã thuộc (${selectedCount})`
            : `Đưa lại vào kho (${selectedCount})`}
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isBulkMutating}
          onClick={onClearSelection}
        >
          Bỏ chọn
        </Button>
      </div>
    </div>
  )
}

export interface MistakesPaginationBarProps {
  pageIndex: number
  pageCount: number
  pageSize: number
  visibleRowCount: number
  totalRowCount: number
  canPreviousPage: boolean
  canNextPage: boolean
  onPageSizeChange: (pageSize: number) => void
  onPreviousPage: () => void
  onNextPage: () => void
}

export function MistakesPaginationBar({
  pageIndex,
  pageCount,
  pageSize,
  visibleRowCount,
  totalRowCount,
  canPreviousPage,
  canNextPage,
  onPageSizeChange,
  onPreviousPage,
  onNextPage,
}: MistakesPaginationBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
      <p className="text-muted-foreground tabular-nums">
        Trang {pageIndex + 1} / {pageCount} · Hiển thị {visibleRowCount} / {totalRowCount} câu
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <Select
          items={PAGE_SIZE_ITEMS}
          value={String(pageSize)}
          onValueChange={(value) => {
            const parsed = Number.parseInt(value ?? '20', 10)
            if (Number.isFinite(parsed) && parsed > 0) {
              onPageSizeChange(parsed)
            }
          }}
        >
          <SelectTrigger className="h-8 w-28 text-xs" aria-label="Số dòng mỗi trang">
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            <SelectGroup>
              {PAGE_SIZE_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!canPreviousPage}
            onClick={onPreviousPage}
          >
            <ChevronLeftIcon data-icon="inline-start" aria-hidden="true" />
            Trước
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!canNextPage}
            onClick={onNextPage}
          >
            Sau
            <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  )
}
