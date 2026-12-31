'use client'

import { CheckCircle2Icon, PlayIcon, RotateCcwIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Item, ItemActions, ItemContent } from '@/components/ui/item'
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { cn } from '@/lib/utils'
import { MAX_SELECTED_PRACTICE_IDS, type MistakeStatus } from '../schemas'

const PAGE_SIZE_ITEMS = [
  { value: '10', label: '10 / trang' },
  { value: '20', label: '20 / trang' },
  { value: '50', label: '50 / trang' },
]

function buildPageSlots(currentPage: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, idx) => idx)
  }
  const slots: Array<number | 'ellipsis'> = [0]
  if (currentPage > 2) slots.push('ellipsis')
  const start = Math.max(1, currentPage - 1)
  const end = Math.min(totalPages - 2, currentPage + 1)
  for (let i = start; i <= end; i += 1) {
    slots.push(i)
  }
  if (currentPage < totalPages - 3) slots.push('ellipsis')
  slots.push(totalPages - 1)
  return slots
}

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
    <Item
      variant="outline"
      size="sm"
      className="border-primary/25 bg-accent/60 rounded-xl px-4 py-2.5"
    >
      <ItemContent className="flex-row flex-wrap items-center gap-2 text-sm">
        <Badge variant="default" className="tabular-nums">
          Đã chọn {selectedCount} câu
        </Badge>
        {status === 'ACTIVE' && exceedsSelectedPracticeCap ? (
          <span className="text-muted-foreground text-xs">
            Chọn tay tối đa {MAX_SELECTED_PRACTICE_IDS} câu để ôn; muốn ôn nhiều hơn hãy dùng nút
            &ldquo;Ôn ngay câu đang lọc&rdquo;.
          </span>
        ) : null}
      </ItemContent>

      <ItemActions className="flex-wrap">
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
      </ItemActions>
    </Item>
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
  onPageIndexChange?: (pageIndex: number) => void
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
  onPageIndexChange,
  onPreviousPage,
  onNextPage,
}: MistakesPaginationBarProps) {
  const safePageCount = Math.max(1, pageCount)
  const pageSlots = buildPageSlots(pageIndex, safePageCount)

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
      <p className="text-muted-foreground tabular-nums">
        Trang {pageIndex + 1} / {safePageCount} · Hiển thị {visibleRowCount} / {totalRowCount} câu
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

        <Pagination className="mx-0 w-auto">
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                href="#"
                text="Trước"
                aria-label="Trang trước"
                aria-disabled={!canPreviousPage}
                tabIndex={canPreviousPage ? undefined : -1}
                className={cn(!canPreviousPage && 'pointer-events-none opacity-50')}
                onClick={(event) => {
                  event.preventDefault()
                  if (canPreviousPage) onPreviousPage()
                }}
              />
            </PaginationItem>

            {onPageIndexChange
              ? pageSlots.map((slot, idx) =>
                  slot === 'ellipsis' ? (
                    <PaginationItem key={`ellipsis-${idx}`}>
                      <PaginationEllipsis />
                    </PaginationItem>
                  ) : (
                    <PaginationItem key={slot} className="hidden sm:block">
                      <PaginationLink
                        href="#"
                        isActive={slot === pageIndex}
                        className="tabular-nums"
                        onClick={(event) => {
                          event.preventDefault()
                          onPageIndexChange(slot)
                        }}
                      >
                        {slot + 1}
                      </PaginationLink>
                    </PaginationItem>
                  ),
                )
              : null}

            <PaginationItem>
              <PaginationNext
                href="#"
                text="Sau"
                aria-label="Trang sau"
                aria-disabled={!canNextPage}
                tabIndex={canNextPage ? undefined : -1}
                className={cn(!canNextPage && 'pointer-events-none opacity-50')}
                onClick={(event) => {
                  event.preventDefault()
                  if (canNextPage) onNextPage()
                }}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </div>
    </div>
  )
}
