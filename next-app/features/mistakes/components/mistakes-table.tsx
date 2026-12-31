'use client'

import {
  useTable,
  type ExpandedState,
  type PaginationState,
  type RowSelectionState,
  type SortingState,
  type Updater,
} from '@tanstack/react-table'
import * as React from 'react'
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'
import type { MistakeItem, MistakeSortDirection, MistakeSortField, MistakeStatus } from '../schemas'
import { MistakeRowDetail } from './mistake-row-detail'
import { createMistakeTableColumns, mistakeTableFeatures } from './mistakes-table-columns'
import { MistakesBulkActionBar, MistakesPaginationBar } from './mistakes-table-controls'

export interface MistakesTableProps {
  data: MistakeItem[]
  status: MistakeStatus
  sortField: MistakeSortField
  sortDirection: MistakeSortDirection
  rowSelection: RowSelectionState
  pendingQuestionIds: ReadonlySet<string>
  isBulkMutating: boolean
  onSortChange: (field: MistakeSortField, direction: MistakeSortDirection) => void
  onRowSelectionChange: React.Dispatch<React.SetStateAction<RowSelectionState>>
  onQuickEdit: (item: MistakeItem) => void
  onToggleRowStatus: (item: MistakeItem) => void
  onBulkToggleStatus: (questionIds: string[]) => void
  onPracticeSelected: (questionIds: string[]) => void
}

export function MistakesTable({
  data,
  status,
  sortField,
  sortDirection,
  rowSelection,
  pendingQuestionIds,
  isBulkMutating,
  onSortChange,
  onRowSelectionChange,
  onQuickEdit,
  onToggleRowStatus,
  onBulkToggleStatus,
  onPracticeSelected,
}: MistakesTableProps) {
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 20,
  })
  const [expanded, setExpanded] = React.useState<ExpandedState>({})

  const sorting = React.useMemo<SortingState>(
    () => [{ id: sortField, desc: sortDirection === 'desc' }],
    [sortField, sortDirection],
  )

  const handleSortingChange = React.useCallback(
    (updater: Updater<SortingState>) => {
      const next = typeof updater === 'function' ? updater(sorting) : updater
      const first = next[0]
      if (!first) {
        onSortChange('lastWrongAt', 'desc')
        return
      }
      const field: MistakeSortField =
        first.id === 'wrongCount' || first.id === 'quizSetTitle' || first.id === 'lastWrongAt'
          ? first.id
          : 'lastWrongAt'
      onSortChange(field, first.desc ? 'desc' : 'asc')
    },
    [onSortChange, sorting],
  )

  const columns = React.useMemo(
    () =>
      createMistakeTableColumns({
        status,
        isBulkMutating,
        pendingQuestionIds,
        onQuickEdit,
        onToggleRowStatus,
      }),
    [isBulkMutating, onQuickEdit, onToggleRowStatus, pendingQuestionIds, status],
  )

  const table = useTable({
    features: mistakeTableFeatures,
    data,
    columns,
    getRowId: (row) => row.questionId,
    getRowCanExpand: () => true,
    enableRowSelection: true,
    enableMultiRowSelection: true,
    autoResetPageIndex: true,
    state: {
      sorting,
      pagination,
      rowSelection,
      expanded,
    },
    onSortingChange: handleSortingChange,
    onPaginationChange: setPagination,
    onRowSelectionChange,
    onExpandedChange: setExpanded,
  })

  const visibleRowIds = React.useMemo(() => new Set(data.map((item) => item.questionId)), [data])
  const selectedIds = React.useMemo(
    () => Object.keys(rowSelection).filter((id) => rowSelection[id] && visibleRowIds.has(id)),
    [rowSelection, visibleRowIds],
  )
  const selectedPractizableIds = React.useMemo(() => {
    const validSet = new Set(
      data.filter((item) => item.isValidForPractice).map((item) => item.questionId),
    )
    return selectedIds.filter((id) => validSet.has(id))
  }, [data, selectedIds])

  const pageCount = Math.max(1, table.getPageCount())
  const currentPageIndex = table.state.pagination.pageIndex
  const currentPageSize = table.state.pagination.pageSize
  const paginatedRows = table.getRowModel().rows

  return (
    <div className="flex flex-col gap-3">
      <MistakesBulkActionBar
        status={status}
        selectedIds={selectedIds}
        selectedPractizableIds={selectedPractizableIds}
        isBulkMutating={isBulkMutating}
        onPracticeSelected={onPracticeSelected}
        onBulkToggleStatus={onBulkToggleStatus}
        onClearSelection={() => onRowSelectionChange({})}
      />

      <div className="border-border bg-card overflow-hidden rounded-2xl border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="bg-muted/40 hover:bg-muted/40">
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort()
                  const sorted = header.column.getIsSorted()
                  return (
                    <TableHead
                      key={header.id}
                      className={cn(
                        header.id === 'select' && 'w-10 pl-4',
                        header.id === 'expand' && 'w-10 px-1',
                        header.id === 'actions' && 'pr-4 text-right',
                      )}
                    >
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
            {paginatedRows.map((row) => (
              <React.Fragment key={row.id}>
                <TableRow data-state={row.getIsSelected() ? 'selected' : undefined}>
                  {row.getAllCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={cn(
                        cell.column.id === 'select' && 'w-10 pl-4',
                        cell.column.id === 'expand' && 'w-10 px-1',
                        cell.column.id === 'actions' && 'pr-4',
                      )}
                    >
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
                {row.getIsExpanded() ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={row.getAllCells().length} className="p-3">
                      <MistakeRowDetail
                        item={row.original}
                        isMutating={
                          isBulkMutating || pendingQuestionIds.has(row.original.questionId)
                        }
                        onQuickEdit={onQuickEdit}
                        onToggleStatus={onToggleRowStatus}
                      />
                    </TableCell>
                  </TableRow>
                ) : null}
              </React.Fragment>
            ))}
          </TableBody>
        </Table>
      </div>

      <MistakesPaginationBar
        pageIndex={currentPageIndex}
        pageCount={pageCount}
        pageSize={currentPageSize}
        visibleRowCount={paginatedRows.length}
        totalRowCount={data.length}
        canPreviousPage={table.getCanPreviousPage()}
        canNextPage={table.getCanNextPage()}
        onPageSizeChange={(size) => table.setPageSize(size)}
        onPageIndexChange={(idx) => table.setPageIndex(idx)}
        onPreviousPage={() => table.previousPage()}
        onNextPage={() => table.nextPage()}
      />
    </div>
  )
}
