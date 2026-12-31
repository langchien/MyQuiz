'use client'

import {
  useTable,
  type PaginationState,
  type SortingState,
  type Updater,
} from '@tanstack/react-table'
import * as React from 'react'
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  FilterXIcon,
  HistoryIcon,
  SearchIcon,
  XIcon,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'
import type { RecentAttemptItem, StatsSourceFilter } from '../schemas'
import { filterRecentAttempts } from '../stats-logic'
import {
  createRecentAttemptColumns,
  recentAttemptsTableFeatures,
} from './stats-recent-attempts-columns'

const SOURCE_FILTER_ITEMS: ReadonlyArray<{ value: StatsSourceFilter; label: string }> = [
  { value: 'ALL', label: 'Mọi loại phiên' },
  { value: 'QUIZ_SET', label: 'Bộ đề lẻ' },
  { value: 'CUSTOM_PRACTICE', label: 'Làm bài tổng hợp' },
  { value: 'MISTAKE_REVIEW', label: 'Ôn Kho câu sai' },
]

const PAGE_SIZE_ITEMS = [
  { value: '10', label: '10 / trang' },
  { value: '20', label: '20 / trang' },
  { value: '50', label: '50 / trang' },
]

function buildPageSlots(currentPage: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 5) return Array.from({ length: totalPages }, (_, idx) => idx)
  const slots: Array<number | 'ellipsis'> = [0]
  if (currentPage > 2) slots.push('ellipsis')
  for (let i = Math.max(1, currentPage - 1); i <= Math.min(totalPages - 2, currentPage + 1); i += 1) {
    slots.push(i)
  }
  if (currentPage < totalPages - 3) slots.push('ellipsis')
  slots.push(totalPages - 1)
  return slots
}

function isStatsSourceFilter(value: string | null): value is StatsSourceFilter {
  return (
    value === 'ALL' ||
    value === 'QUIZ_SET' ||
    value === 'CUSTOM_PRACTICE' ||
    value === 'MISTAKE_REVIEW'
  )
}

export interface StatsRecentAttemptsTableProps {
  attempts: readonly RecentAttemptItem[]
  totalAttemptsInRange: number
  truncated: boolean
  initialSourceFilter: StatsSourceFilter
  initialQuery: string
}

export function StatsRecentAttemptsTable({
  attempts,
  totalAttemptsInRange,
  truncated,
  initialSourceFilter,
  initialQuery,
}: StatsRecentAttemptsTableProps) {
  const [sourceFilter, setSourceFilter] = React.useState<StatsSourceFilter>(initialSourceFilter)
  const [query, setQuery] = React.useState(initialQuery)
  const [sorting, setSorting] = React.useState<SortingState>([{ id: 'completedAt', desc: true }])
  const [pagination, setPagination] = React.useState<PaginationState>({ pageIndex: 0, pageSize: 10 })

  const filteredData = React.useMemo(
    () => filterRecentAttempts(attempts, { source: sourceFilter, query }),
    [attempts, sourceFilter, query],
  )
  const columns = React.useMemo(() => createRecentAttemptColumns(), [])

  const handleSortingChange = React.useCallback((updater: Updater<SortingState>) => {
    setSorting((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      return next.length > 0 ? next : [{ id: 'completedAt', desc: true }]
    })
  }, [])

  const table = useTable({
    features: recentAttemptsTableFeatures,
    data: filteredData,
    columns,
    getRowId: (row) => row.id,
    autoResetPageIndex: true,
    state: { sorting, pagination },
    onSortingChange: handleSortingChange,
    onPaginationChange: setPagination,
  })

  const pageCount = Math.max(1, table.getPageCount())
  const currentPageIndex = table.state.pagination.pageIndex
  const currentPageSize = table.state.pagination.pageSize
  const visibleRows = table.getRowModel().rows
  const hasFilters = sourceFilter !== 'ALL' || query.trim().length > 0
  const canPrev = table.getCanPreviousPage()
  const canNext = table.getCanNextPage()
  const pageSlots = buildPageSlots(currentPageIndex, pageCount)

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <HistoryIcon className="text-muted-foreground size-4" aria-hidden="true" />
          <span>Lịch sử các phiên làm bài gần đây</span>
        </CardTitle>
        <CardDescription className="tabular-nums">
          {truncated
            ? `Hiển thị ${attempts.length} phiên gần nhất trong tổng số ${totalAttemptsInRange} phiên.`
            : `Tổng cộng ${attempts.length} phiên hoàn thành trong giai đoạn đang xem.`}
        </CardDescription>
        <CardAction>
          <Badge variant="secondary" className="tabular-nums">
            {filteredData.length} phiên khớp lọc
          </Badge>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <InputGroup className="min-w-52 flex-1">
            <InputGroupAddon align="inline-start">
              <SearchIcon aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Tìm theo tên bộ đề hoặc nguồn phiên..."
              aria-label="Tìm lịch sử phiên làm bài"
            />
            {query.length > 0 ? (
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  type="button"
                  size="icon-xs"
                  aria-label="Xóa từ khóa tìm kiếm"
                  onClick={() => setQuery('')}
                >
                  <XIcon aria-hidden="true" />
                </InputGroupButton>
              </InputGroupAddon>
            ) : null}
          </InputGroup>

          <Select
            items={SOURCE_FILTER_ITEMS}
            value={sourceFilter}
            onValueChange={(value) => {
              if (isStatsSourceFilter(value)) setSourceFilter(value)
            }}
          >
            <SelectTrigger className="w-44" aria-label="Lọc theo loại phiên">
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                {SOURCE_FILTER_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          {hasFilters ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSourceFilter('ALL')
                setQuery('')
              }}
            >
              <XIcon data-icon="inline-start" aria-hidden="true" />
              Xóa lọc
            </Button>
          ) : null}
        </div>

        {filteredData.length === 0 ? (
          <Empty className="border-border border py-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FilterXIcon aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle className="text-base">Không có phiên khớp bộ lọc</EmptyTitle>
              <EmptyDescription>
                Không có phiên làm bài nào khớp với bộ lọc hiện tại.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            <div className="border-border overflow-hidden rounded-xl border">
              <Table>
                <TableHeader>
                  {table.getHeaderGroups().map((headerGroup) => (
                    <TableRow key={headerGroup.id} className="bg-muted/40 hover:bg-muted/40">
                      {headerGroup.headers.map((header) => {
                        const canSort = header.column.getCanSort()
                        const sorted = header.column.getIsSorted()
                        return (
                          <TableHead key={header.id}>
                            {header.isPlaceholder ? null : canSort ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="xs"
                                className="-ml-2 h-8 px-2 font-medium"
                                onClick={header.column.getToggleSortingHandler()}
                              >
                                <table.FlexRender header={header} />
                                {sorted === 'asc' ? (
                                  <ArrowUpIcon data-icon="inline-end" aria-hidden="true" />
                                ) : sorted === 'desc' ? (
                                  <ArrowDownIcon data-icon="inline-end" aria-hidden="true" />
                                ) : (
                                  <ArrowUpDownIcon
                                    data-icon="inline-end"
                                    className="text-muted-foreground"
                                    aria-hidden="true"
                                  />
                                )}
                              </Button>
                            ) : (
                              <table.FlexRender header={header} />
                            )}
                          </TableHead>
                        )
                      })}
                    </TableRow>
                  ))}
                </TableHeader>
                <TableBody>
                  {visibleRows.map((row) => (
                    <TableRow key={row.id}>
                      {row.getAllCells().map((cell) => (
                        <TableCell key={cell.id}>
                          <table.FlexRender cell={cell} />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <p className="text-muted-foreground tabular-nums">
                Trang {currentPageIndex + 1} / {pageCount} · Hiển thị {visibleRows.length} /{' '}
                {filteredData.length} phiên
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <Select
                  items={PAGE_SIZE_ITEMS}
                  value={String(currentPageSize)}
                  onValueChange={(value) => {
                    const parsed = Number.parseInt(value ?? '10', 10)
                    if (Number.isFinite(parsed) && parsed > 0) {
                      table.setPageSize(parsed)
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
                        aria-disabled={!canPrev}
                        tabIndex={canPrev ? undefined : -1}
                        className={cn(!canPrev && 'pointer-events-none opacity-50')}
                        onClick={(event) => {
                          event.preventDefault()
                          if (canPrev) table.previousPage()
                        }}
                      />
                    </PaginationItem>

                    {pageSlots.map((slot, idx) =>
                      slot === 'ellipsis' ? (
                        <PaginationItem key={`ellipsis-${idx}`}>
                          <PaginationEllipsis />
                        </PaginationItem>
                      ) : (
                        <PaginationItem key={slot} className="hidden sm:block">
                          <PaginationLink
                            href="#"
                            isActive={slot === currentPageIndex}
                            className="tabular-nums"
                            onClick={(event) => {
                              event.preventDefault()
                              table.setPageIndex(slot)
                            }}
                          >
                            {slot + 1}
                          </PaginationLink>
                        </PaginationItem>
                      ),
                    )}

                    <PaginationItem>
                      <PaginationNext
                        href="#"
                        text="Sau"
                        aria-label="Trang sau"
                        aria-disabled={!canNext}
                        tabIndex={canNext ? undefined : -1}
                        className={cn(!canNext && 'pointer-events-none opacity-50')}
                        onClick={(event) => {
                          event.preventDefault()
                          if (canNext) table.nextPage()
                        }}
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
