'use client'

import type { RowSelectionState } from '@tanstack/react-table'
import { useRouter } from 'next/navigation'
import * as React from 'react'
import { AlertCircleIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { toast } from '@/components/ui/toast'
import { QuickEditQuestionSheet, type EditableQuestion } from '@/features/editor/public-client'
import { isValidPracticeQuestion } from '@/features/quiz/engine'
import { markMistakesResolvedAction, reopenMistakesAction } from '../actions'
import type {
  MistakeFilter,
  MistakeItem,
  MistakeSortDirection,
  MistakeSortField,
  MistakeStatus,
  MistakeWorkspaceData,
} from '../schemas'
import { buildMistakePracticeUrl, filterMistakeItems } from '../search-params'
import { MistakesEmptyState } from './mistakes-empty-state'
import { MistakesFilterBar } from './mistakes-filter-bar'
import { MistakesReviewToolbar } from './mistakes-review-toolbar'
import { MistakesTable } from './mistakes-table'

export interface MistakesWorkspaceProps {
  initialData: MistakeWorkspaceData
  initialFilter: MistakeFilter
  initialSortField: MistakeSortField
  initialSortDirection: MistakeSortDirection
}

export function MistakesWorkspace({
  initialData,
  initialFilter,
  initialSortField,
  initialSortDirection,
}: MistakesWorkspaceProps) {
  const router = useRouter()

  const [prevInitialItems, setPrevInitialItems] = React.useState(initialData.items)
  const [items, setItems] = React.useState<MistakeItem[]>(() => initialData.items)
  if (prevInitialItems !== initialData.items) {
    setPrevInitialItems(initialData.items)
    setItems(initialData.items)
  }

  const [filter, setFilter] = React.useState<MistakeFilter>(() => initialFilter)
  const [sortField, setSortField] = React.useState<MistakeSortField>(() => initialSortField)
  const [sortDirection, setSortDirection] = React.useState<MistakeSortDirection>(
    () => initialSortDirection,
  )
  const [limitChoice, setLimitChoice] = React.useState<string>('all')
  const [shuffleQuestions, setShuffleQuestions] = React.useState(false)
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({})
  const [pendingQuestionIds, setPendingQuestionIds] = React.useState<Set<string>>(() => new Set())
  const [isBulkMutating, setIsBulkMutating] = React.useState(false)
  const [editingItem, setEditingItem] = React.useState<MistakeItem | null>(null)

  const activeCount = React.useMemo(
    () => items.filter((item) => item.status === 'ACTIVE').length,
    [items],
  )
  const resolvedCount = React.useMemo(
    () => items.filter((item) => item.status === 'RESOLVED').length,
    [items],
  )

  const filteredItems = React.useMemo(() => filterMistakeItems(items, filter), [items, filter])
  const validFilteredCount = React.useMemo(
    () => filteredItems.filter((item) => item.isValidForPractice).length,
    [filteredItems],
  )

  const parsedLimit = limitChoice === 'all' ? null : Number.parseInt(limitChoice, 10) || null
  const reviewSessionCount =
    parsedLimit === null ? validFilteredCount : Math.min(validFilteredCount, parsedLimit)

  const handleStatusTabChange = (nextValue: string) => {
    const nextStatus: MistakeStatus = nextValue === 'RESOLVED' ? 'RESOLVED' : 'ACTIVE'
    setFilter((prev) => ({ ...prev, status: nextStatus }))
    setRowSelection({})
  }

  const handleFilterChange = (next: MistakeFilter) => {
    setFilter(next)
    setRowSelection({})
  }

  const handleResetFilters = () => {
    setFilter((prev) => ({ ...prev, folderId: null, tagIds: [], tagMatchMode: 'any', query: '' }))
    setRowSelection({})
  }

  const runStatusMutation = async (
    questionIds: string[],
    targetStatus: MistakeStatus,
    bulk: boolean,
  ) => {
    if (questionIds.length === 0) return

    if (bulk) {
      setIsBulkMutating(true)
    } else {
      setPendingQuestionIds((prev) => new Set([...prev, ...questionIds]))
    }

    try {
      const result =
        targetStatus === 'RESOLVED'
          ? await markMistakesResolvedAction({ questionIds })
          : await reopenMistakesAction({ questionIds })

      if (!result.ok) {
        toast.add({
          title: 'Không thể cập nhật Kho câu sai',
          description: result.error,
          type: 'error',
        })
        return
      }

      const changedSet = new Set(result.data.questionIds.map((id) => id.toLowerCase()))
      const nowIso = new Date().toISOString()

      setItems((prev) =>
        prev.map((item) => {
          if (!changedSet.has(item.questionId.toLowerCase())) return item
          return targetStatus === 'RESOLVED'
            ? { ...item, status: 'RESOLVED', resolvedAtIso: nowIso, resolvedReason: 'MANUAL' }
            : { ...item, status: 'ACTIVE', resolvedAtIso: null, resolvedReason: null }
        }),
      )

      setRowSelection((prev) => {
        const next: RowSelectionState = {}
        for (const [key, value] of Object.entries(prev)) {
          if (value && !changedSet.has(key.toLowerCase())) next[key] = true
        }
        return next
      })

      toast.add({
        title:
          targetStatus === 'RESOLVED'
            ? `Đã đánh dấu ${result.data.updatedCount} câu đã thuộc`
            : `Đã đưa ${result.data.updatedCount} câu lại vào Kho câu sai`,
        description:
          targetStatus === 'RESOLVED'
            ? 'Bạn luôn có thể xem lại hoặc đưa về kho từ tab "Đã thuộc".'
            : 'Câu hỏi đã sẵn sàng xuất hiện lại trong các phiên ôn tập.',
        type: 'success',
      })
      router.refresh()
    } finally {
      if (bulk) {
        setIsBulkMutating(false)
      } else {
        setPendingQuestionIds((prev) => {
          const next = new Set(prev)
          for (const id of questionIds) next.delete(id)
          return next
        })
      }
    }
  }

  const handlePracticeFiltered = () => {
    if (reviewSessionCount === 0) return
    router.push(
      buildMistakePracticeUrl({
        folderId: filter.folderId,
        tagIds: filter.tagIds,
        tagMatchMode: filter.tagMatchMode,
        query: filter.query,
        sortField,
        sortDirection,
        limit: parsedLimit ?? 'all',
        shuffleQuestions,
      }),
    )
  }

  const handlePracticeSelected = (selectedIds: string[]) => {
    if (selectedIds.length === 0) return
    router.push(
      buildMistakePracticeUrl({
        folderId: filter.folderId,
        tagIds: filter.tagIds,
        tagMatchMode: filter.tagMatchMode,
        query: filter.query,
        sortField,
        sortDirection,
        selectedQuestionIds: selectedIds,
        shuffleQuestions,
      }),
    )
  }

  const handleQuickEditSaved = (saved: EditableQuestion) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.questionId !== saved.id) return item
        const nextOptions = saved.options.map((opt) => ({
          id: opt.id,
          text: opt.text,
          isCorrect: opt.isCorrect,
          explanation: opt.explanation,
          position: opt.position,
        }))
        return {
          ...item,
          question: {
            id: saved.id,
            quizSetId: saved.quizSetId,
            type: saved.type,
            content: saved.content,
            hint: saved.hint,
            explanation: saved.explanation,
            imageUrl: saved.imageUrl,
            explanationImageUrl: saved.explanationImageUrl,
            caseSensitive: saved.caseSensitive,
            position: saved.position,
            options: nextOptions,
          },
          isValidForPractice: isValidPracticeQuestion({
            type: saved.type,
            options: nextOptions,
          }),
        }
      }),
    )
    toast.add({
      title: 'Đã cập nhật câu hỏi',
      description: 'Nội dung trong Kho câu sai đã đồng bộ theo câu gốc mà vẫn giữ số lần sai.',
      type: 'success',
    })
    router.refresh()
  }

  const hasFiltersApplied = Boolean(
    filter.folderId !== null || filter.tagIds.length > 0 || filter.query.trim().length > 0,
  )

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Kho câu sai</h1>
            <Badge variant={activeCount > 0 ? 'destructive' : 'secondary'} className="tabular-nums">
              {activeCount} đang cần ôn
            </Badge>
          </div>
          <p className="text-muted-foreground max-w-2xl text-sm lg:text-base">
            Tự động gom mọi câu làm sai để ôn tập trung. Câu sẽ tự gỡ khi bạn làm đúng lại mà không
            cần mở gợi ý.
          </p>
        </div>
      </section>

      {!initialData.ok ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Chưa thể tải Kho câu sai</AlertTitle>
          <AlertDescription>
            {initialData.error ?? 'Hãy kiểm tra kết nối PostgreSQL rồi thử tải lại trang.'}
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <MistakesReviewToolbar
            status={filter.status}
            activeCount={activeCount}
            resolvedCount={resolvedCount}
            limitChoice={limitChoice}
            shuffleQuestions={shuffleQuestions}
            reviewSessionCount={reviewSessionCount}
            onStatusTabChange={handleStatusTabChange}
            onLimitChoiceChange={setLimitChoice}
            onShuffleQuestionsChange={setShuffleQuestions}
            onPracticeFiltered={handlePracticeFiltered}
          />

          <MistakesFilterBar
            folderTree={initialData.folderTree}
            tags={initialData.tags}
            filter={filter}
            sortField={sortField}
            sortDirection={sortDirection}
            onFilterChange={handleFilterChange}
            onSortChange={(field, direction) => {
              setSortField(field)
              setSortDirection(direction)
            }}
            onResetFilters={handleResetFilters}
          />

          {filteredItems.length === 0 ? (
            <MistakesEmptyState
              status={filter.status}
              hasFiltersApplied={hasFiltersApplied}
              resolvedCount={resolvedCount}
              onResetFilters={handleResetFilters}
              onSwitchToResolved={() => handleStatusTabChange('RESOLVED')}
            />
          ) : (
            <MistakesTable
              data={filteredItems}
              status={filter.status}
              sortField={sortField}
              sortDirection={sortDirection}
              rowSelection={rowSelection}
              pendingQuestionIds={pendingQuestionIds}
              isBulkMutating={isBulkMutating}
              onSortChange={(field, direction) => {
                setSortField(field)
                setSortDirection(direction)
              }}
              onRowSelectionChange={setRowSelection}
              onQuickEdit={(item) => setEditingItem(item)}
              onToggleRowStatus={(item) =>
                void runStatusMutation(
                  [item.questionId],
                  item.status === 'ACTIVE' ? 'RESOLVED' : 'ACTIVE',
                  false,
                )
              }
              onBulkToggleStatus={(ids) =>
                void runStatusMutation(
                  ids,
                  filter.status === 'ACTIVE' ? 'RESOLVED' : 'ACTIVE',
                  true,
                )
              }
              onPracticeSelected={handlePracticeSelected}
            />
          )}
        </>
      )}

      <QuickEditQuestionSheet
        open={editingItem !== null}
        onOpenChange={(open) => {
          if (!open) setEditingItem(null)
        }}
        question={editingItem?.question ?? null}
        context="summary"
        suppressSuccessToast
        onSaved={handleQuickEditSaved}
      />
    </div>
  )
}
