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
  ChevronLeftIcon,
  ChevronRightIcon,
  HistoryIcon,
  SearchIcon,
  XIcon,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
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
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  })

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
    state: {
      sorting,
      pagination,
    },
    onSortingChange: handleSortingChange,
    onPaginationChange: setPagination,
  })

  const pageCount = Math.max(1, table.getPageCount())
  const currentPageIndex = table.state.pagination.pageIndex
  const currentPageSize = table.state.pagination.pageSize
  const visibleRows = table.getRowModel().rows
  const hasFilters = sourceFilter !== 'ALL' || query.trim().length > 0

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <HistoryIcon className="text-muted-foreground size-4" aria-hidden="true" />
              <span>Lịch sử các phiên làm bài gần đây</span>
            </CardTitle>
            <CardDescription className="tabular-nums">
              {truncated
                ? `Hiển thị ${attempts.length} phiên gần nhất trong tổng số ${totalAttemptsInRange} phiên.`
                : `Tổng cộng ${attempts.length} phiên hoàn thành trong giai đoạn đang xem.`}
            </CardDescription>
          </div>
          <Badge variant="secondary" className="tabular-nums">
            {filteredData.length} phiên khớp lọc
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-52 flex-1">
            <SearchIcon
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
              aria-hidden="true"
            />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Tìm theo tên bộ đề hoặc nguồn phiên..."
              aria-label="Tìm lịch sử phiên làm bài"
              className="pl-9"
            />
          </div>

          <Select
            items={SOURCE_FILTER_ITEMS}
            value={sourceFilter}
            onValueChange={(value) => {
              if (
                value === 'ALL' ||
                value === 'QUIZ_SET' ||
                value === 'CUSTOM_PRACTICE' ||
                value === 'MISTAKE_REVIEW'
              ) {
                setSourceFilter(value)
              }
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
          <div className="border-border text-muted-foreground rounded-xl border border-dashed px-4 py-8 text-center text-sm">
            Không có phiên làm bài nào khớp với bộ lọc hiện tại.
          </div>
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

                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!table.getCanPreviousPage()}
                    onClick={() => table.previousPage()}
                  >
                    <ChevronLeftIcon data-icon="inline-start" aria-hidden="true" />
                    Trước
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!table.getCanNextPage()}
                    onClick={() => table.nextPage()}
                  >
                    Sau
                    <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
