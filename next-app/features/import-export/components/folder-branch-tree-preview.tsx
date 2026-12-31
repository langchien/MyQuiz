'use client'

import * as React from 'react'
import {
  AlertCircleIcon,
  ChevronDownIcon,
  FileTextIcon,
  FolderIcon,
  LayersIcon,
  TagIcon,
  TriangleAlertIcon,
} from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Separator } from '@/components/ui/separator'
import type {
  FolderBranchIssue,
  FolderBranchValidationSummary,
  NormalizedFolderBranchNode,
} from '@/lib/export-json-schema'
import { cn } from '@/lib/utils'

const INITIAL_VISIBLE_WARNINGS = 5

export function FolderBranchSummaryCards({ summary }: { summary: FolderBranchValidationSummary }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Thư mục</CardDescription>
          <CardTitle className="text-2xl">{summary.folderCount}</CardTitle>
        </CardHeader>
      </Card>
      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Bộ đề Quiz</CardDescription>
          <CardTitle className="text-2xl">{summary.quizSetCount}</CardTitle>
        </CardHeader>
      </Card>
      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Câu hỏi</CardDescription>
          <CardTitle className="text-2xl">{summary.questionCount}</CardTitle>
        </CardHeader>
      </Card>
      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Bộ thẻ Flashcard</CardDescription>
          <CardTitle className="text-2xl">{summary.flashcardDeckCount}</CardTitle>
        </CardHeader>
      </Card>
      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Tag đi kèm</CardDescription>
          <CardTitle className="text-2xl">{summary.uniqueTagNames.length}</CardTitle>
        </CardHeader>
      </Card>
    </div>
  )
}

export function FolderBranchIssuesAlert({
  errors,
  warnings,
}: {
  errors: readonly FolderBranchIssue[]
  warnings: readonly FolderBranchIssue[]
}) {
  const [showAllWarnings, setShowAllWarnings] = React.useState(false)
  const visibleWarnings = warnings.slice(0, INITIAL_VISIBLE_WARNINGS)
  const overflowWarnings = warnings.slice(INITIAL_VISIBLE_WARNINGS)

  if (errors.length === 0 && warnings.length === 0) {
    return null
  }

  return (
    <div className="flex flex-col gap-3">
      {errors.length > 0 ? (
        <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
          <AlertCircleIcon />
          <AlertTitle>Không thể lưu — Phát hiện {errors.length} lỗi trong nhánh thư mục</AlertTitle>
          <AlertDescription className="mt-1 flex flex-col gap-1.5">
            <ul className="flex flex-col gap-1 text-sm">
              {errors.map((issue, idx) => (
                <li key={`${issue.code}-${idx}`} className="leading-relaxed">
                  {issue.message}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}

      {warnings.length > 0 ? (
        <Alert variant="warning">
          <TriangleAlertIcon />
          <AlertTitle>{warnings.length} cảnh báo tùy chọn (vẫn cho phép lưu)</AlertTitle>
          <AlertDescription className="mt-1 flex flex-col gap-2">
            <ul className="flex flex-col gap-1 text-xs">
              {visibleWarnings.map((issue, idx) => (
                <li key={`${issue.code}-${idx}`}>{issue.message}</li>
              ))}
            </ul>
            {overflowWarnings.length > 0 ? (
              <Collapsible open={showAllWarnings} onOpenChange={setShowAllWarnings}>
                <CollapsibleContent className="flex flex-col gap-1 pt-1">
                  <Separator />
                  <ul className="flex flex-col gap-1 pt-1 text-xs">
                    {overflowWarnings.map((issue, idx) => (
                      <li key={`${issue.code}-more-${idx}`}>{issue.message}</li>
                    ))}
                  </ul>
                </CollapsibleContent>
                <CollapsibleTrigger
                  render={<Button type="button" variant="ghost" size="xs" className="mt-1" />}
                >
                  <ChevronDownIcon
                    data-icon="inline-start"
                    className={cn(
                      'transition-transform duration-150',
                      showAllWarnings && 'rotate-180',
                    )}
                    aria-hidden="true"
                  />
                  {showAllWarnings
                    ? 'Thu gọn cảnh báo'
                    : `Xem thêm ${overflowWarnings.length} cảnh báo khác`}
                </CollapsibleTrigger>
              </Collapsible>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  )
}

function BranchTreePreviewNode({
  node,
  displayName,
  depth,
}: {
  node: NormalizedFolderBranchNode
  displayName?: string
  depth: number
}) {
  return (
    <li className="flex flex-col gap-1.5">
      <div
        className="flex flex-wrap items-center gap-2 text-sm"
        style={{ paddingLeft: `${Math.min(depth, 6) * 16}px` }}
      >
        <FolderIcon className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
        <span className="font-medium">{displayName ?? node.name}</span>
        <Badge variant="outline" className="text-xs font-normal">
          {node.quizSets.length} bộ đề
          {node.flashcardDecks.length > 0 ? ` · ${node.flashcardDecks.length} bộ thẻ` : ''}
          {node.children.length > 0 ? ` · ${node.children.length} thư mục con` : ''}
        </Badge>
      </div>

      {node.quizSets.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {node.quizSets.map((set, idx) => (
            <li
              key={`${set.title}-${idx}`}
              className="text-muted-foreground flex flex-wrap items-center gap-1.5 text-xs"
              style={{ paddingLeft: `${Math.min(depth + 1, 7) * 16 + 4}px` }}
            >
              <FileTextIcon className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="text-foreground">{set.title}</span>
              <Badge variant="secondary" className="text-xs font-normal">
                {set.questions.length} câu
              </Badge>
              {set.tags.map((tag) => (
                <Badge key={tag} variant="outline" className="font-normal">
                  <TagIcon data-icon="inline-start" aria-hidden="true" />
                  {tag}
                </Badge>
              ))}
            </li>
          ))}
        </ul>
      ) : null}

      {node.flashcardDecks.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {node.flashcardDecks.map((deck, idx) => (
            <li
              key={`deck-${deck.title}-${idx}`}
              className="text-muted-foreground flex flex-wrap items-center gap-1.5 text-xs"
              style={{ paddingLeft: `${Math.min(depth + 1, 7) * 16 + 4}px` }}
            >
              <LayersIcon className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="text-foreground">{deck.title}</span>
              <Badge variant="secondary" className="text-xs font-normal">
                {deck.cards.length} thẻ
              </Badge>
              {deck.tags.map((tag) => (
                <Badge key={tag} variant="outline" className="font-normal">
                  <TagIcon data-icon="inline-start" aria-hidden="true" />
                  {tag}
                </Badge>
              ))}
            </li>
          ))}
        </ul>
      ) : null}

      {node.children.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {node.children.map((child, idx) => (
            <BranchTreePreviewNode key={`${child.name}-${idx}`} node={child} depth={depth + 1} />
          ))}
        </ul>
      ) : null}
    </li>
  )
}

export function FolderBranchTreePreviewCard({
  rootFolder,
  displayRootName,
}: {
  rootFolder: NormalizedFolderBranchNode
  displayRootName: string
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Cấu trúc nhánh sẽ được tạo</CardTitle>
        <CardDescription>
          Xem trước cây thư mục và danh sách bộ đề có trong tệp JSON.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-2">
          <BranchTreePreviewNode
            node={rootFolder}
            displayName={displayRootName || rootFolder.name}
            depth={0}
          />
        </ul>
      </CardContent>
    </Card>
  )
}
