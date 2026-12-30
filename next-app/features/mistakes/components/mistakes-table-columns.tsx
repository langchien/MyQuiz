'use client'

import {
  createColumnHelper,
  createExpandedRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  rowExpandingFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
} from '@tanstack/react-table'
import Link from 'next/link'
import {
  CheckCircle2Icon,
  ChevronDownIcon,
  ExternalLinkIcon,
  ImageIcon,
  PencilIcon,
  RotateCcwIcon,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Spinner } from '@/components/ui/spinner'
import { getQuestionTypeShortLabel } from '@/lib/question-types'
import { getQuestionTypeBadgeVariant } from '@/lib/semantic-badges'
import { cn } from '@/lib/utils'
import type { MistakeItem, MistakeStatus } from '../schemas'

const shortDateFormatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short',
  timeStyle: 'short',
})

export const mistakeTableFeatures = tableFeatures({
  rowSortingFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowExpandingFeature,
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  expandedRowModel: createExpandedRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
    text: sortFn_text,
  },
})

const columnHelper = createColumnHelper<typeof mistakeTableFeatures, MistakeItem>()

function toPlainSnippet(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' [code] ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_~-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function formatShortDate(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '—' : shortDateFormatter.format(date)
}

export interface CreateMistakeTableColumnsOptions {
  status: MistakeStatus
  isBulkMutating: boolean
  pendingQuestionIds: ReadonlySet<string>
  onQuickEdit: (item: MistakeItem) => void
  onToggleRowStatus: (item: MistakeItem) => void
}

export function createMistakeTableColumns({
  status,
  isBulkMutating,
  pendingQuestionIds,
  onQuickEdit,
  onToggleRowStatus,
}: CreateMistakeTableColumnsOptions) {
  return columnHelper.columns([
    columnHelper.display({
      id: 'select',
      enableSorting: false,
      header: ({ table }) => (
        <Checkbox
          aria-label="Chọn tất cả câu trên trang hiện tại"
          checked={table.getIsAllPageRowsSelected()}
          indeterminate={!table.getIsAllPageRowsSelected() && table.getIsSomePageRowsSelected()}
          onCheckedChange={(checked) => table.toggleAllPageRowsSelected(Boolean(checked))}
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          aria-label={`Chọn câu hỏi ${row.original.quizSetTitle}`}
          checked={row.getIsSelected()}
          onCheckedChange={(checked) => row.toggleSelected(Boolean(checked))}
        />
      ),
    }),
    columnHelper.display({
      id: 'expand',
      enableSorting: false,
      header: () => <span className="sr-only">Chi tiết</span>,
      cell: ({ row }) => (
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={row.getIsExpanded() ? 'Thu gọn chi tiết câu' : 'Mở xem chi tiết câu'}
          aria-expanded={row.getIsExpanded()}
          onClick={() => row.toggleExpanded()}
        >
          <ChevronDownIcon
            className={cn(
              'size-4 transition-transform duration-150',
              row.getIsExpanded() && 'rotate-180',
            )}
            aria-hidden="true"
          />
        </Button>
      ),
    }),
    columnHelper.accessor((row) => row.quizSetTitle, {
      id: 'quizSetTitle',
      header: 'Câu hỏi & nguồn đề',
      sortFn: (rowA, rowB) => {
        const cmp = rowA.original.quizSetTitle.localeCompare(rowB.original.quizSetTitle, 'vi', {
          sensitivity: 'base',
        })
        if (cmp !== 0) return cmp
        return rowA.original.question.position - rowB.original.question.position
      },
      cell: ({ row }) => {
        const item = row.original
        const snippet = toPlainSnippet(item.question.content)
        const hasImage = Boolean(item.question.imageUrl || item.question.explanationImageUrl)
        return (
          <div className="flex max-w-xl min-w-56 flex-col gap-1.5 whitespace-normal">
            <p className="text-foreground line-clamp-2 text-sm leading-snug font-medium">
              {snippet}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <Badge
                variant={getQuestionTypeBadgeVariant(item.question.type)}
                className="px-1.5 py-0 text-[11px]"
              >
                {getQuestionTypeShortLabel(item.question.type)}
              </Badge>
              <span className="text-muted-foreground truncate">{item.folderPath}</span>
              <span className="text-muted-foreground" aria-hidden="true">
                ·
              </span>
              <Link
                href={`/sets/${item.quizSetId}`}
                className="text-foreground hover:text-brand truncate underline-offset-4 hover:underline"
              >
                {item.quizSetTitle}
              </Link>
              {hasImage ? (
                <Badge variant="info" className="gap-1 px-1.5 py-0 text-[11px]">
                  <ImageIcon className="size-3" aria-hidden="true" />
                  Ảnh
                </Badge>
              ) : null}
              {item.tags.slice(0, 3).map((tag) => (
                <Badge key={tag.id} variant="outline" className="px-1.5 py-0 text-[11px]">
                  #{tag.name}
                </Badge>
              ))}
              {item.tags.length > 3 ? (
                <span className="text-muted-foreground text-[11px]">+{item.tags.length - 3}</span>
              ) : null}
            </div>
          </div>
        )
      },
    }),
    columnHelper.accessor((row) => row.wrongCount, {
      id: 'wrongCount',
      header: 'Số lần sai',
      sortFn: 'basic',
      cell: ({ row }) => {
        const count = row.original.wrongCount
        return (
          <Badge
            variant={count >= 3 ? 'destructive' : count === 2 ? 'warning' : 'secondary'}
            className="font-mono tabular-nums"
          >
            {count} lần
          </Badge>
        )
      },
    }),
    columnHelper.accessor((row) => Date.parse(row.lastWrongAtIso), {
      id: 'lastWrongAt',
      header: status === 'RESOLVED' ? 'Sai gần nhất / Đã thuộc' : 'Sai gần nhất',
      sortFn: 'basic',
      cell: ({ row }) => {
        const item = row.original
        return (
          <div className="flex flex-col gap-0.5 text-xs tabular-nums">
            <span className="text-foreground">{formatShortDate(item.lastWrongAtIso)}</span>
            {item.status === 'RESOLVED' && item.resolvedAtIso ? (
              <span className="text-success text-[11px]">
                {item.resolvedReason === 'AUTO_CORRECT' ? 'Tự gỡ' : 'Thủ công'} ·{' '}
                {formatShortDate(item.resolvedAtIso)}
              </span>
            ) : null}
          </div>
        )
      },
    }),
    columnHelper.display({
      id: 'actions',
      enableSorting: false,
      header: () => <span className="sr-only">Thao tác</span>,
      cell: ({ row }) => {
        const item = row.original
        const isBusy = isBulkMutating || pendingQuestionIds.has(item.questionId)
        return (
          <div className="flex items-center justify-end gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Sửa nhanh câu hỏi"
              onClick={() => onQuickEdit(item)}
              disabled={isBusy}
            >
              <PencilIcon aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Mở bộ đề gốc"
              render={<Link href={`/sets/${item.quizSetId}`} />}
              nativeButton={false}
            >
              <ExternalLinkIcon aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant={item.status === 'ACTIVE' ? 'outline' : 'secondary'}
              size="xs"
              onClick={() => onToggleRowStatus(item)}
              disabled={isBusy}
            >
              {isBusy ? (
                <Spinner data-icon="inline-start" />
              ) : item.status === 'ACTIVE' ? (
                <CheckCircle2Icon data-icon="inline-start" aria-hidden="true" />
              ) : (
                <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              )}
              {item.status === 'ACTIVE' ? 'Đã thuộc' : 'Ôn lại'}
            </Button>
          </div>
        )
      },
    }),
  ])
}
