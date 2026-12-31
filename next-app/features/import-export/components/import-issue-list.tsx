'use client'

import * as React from 'react'
import { AlertCircleIcon, ChevronDownIcon, TriangleAlertIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Item, ItemActions, ItemContent, ItemGroup, ItemSeparator } from '@/components/ui/item'
import { Separator } from '@/components/ui/separator'
import type { QuizImportIssue } from '@/lib/quiz-json-schema'
import { cn } from '@/lib/utils'

export interface ImportIssueListProps {
  errors: readonly QuizImportIssue[]
  warnings: readonly QuizImportIssue[]
  onJumpToQuestion?: (questionNumber: number) => void
}

const INITIAL_VISIBLE_WARNINGS = 4

function formatIssueBadge(issue: QuizImportIssue): string {
  if (issue.questionNumber !== undefined && issue.optionNumber !== undefined) {
    return `Câu ${issue.questionNumber} · PA ${issue.optionNumber}`
  }
  if (issue.questionNumber !== undefined) {
    return `Câu ${issue.questionNumber}`
  }
  if (issue.location?.line !== undefined) {
    return `Dòng ${issue.location.line}`
  }
  return 'Cấu trúc JSON'
}

function IssueRow({
  issue,
  variant,
  onJumpToQuestion,
}: {
  issue: QuizImportIssue
  variant: 'error' | 'warning'
  onJumpToQuestion?: (questionNumber: number) => void
}) {
  return (
    <Item size="xs" className="flex-col items-stretch gap-1.5 rounded-none border-0 px-0 py-1.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <ItemContent className="min-w-0 flex-row flex-wrap items-baseline gap-2">
          <Badge variant={variant === 'error' ? 'destructive' : 'warning'} className="shrink-0">
            {formatIssueBadge(issue)}
          </Badge>
          <span className="text-foreground text-sm leading-relaxed">{issue.message}</span>
        </ItemContent>

        {issue.questionNumber !== undefined && onJumpToQuestion ? (
          <ItemActions className="shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => onJumpToQuestion(issue.questionNumber!)}
            >
              Xem câu {issue.questionNumber}
            </Button>
          </ItemActions>
        ) : null}
      </div>

      {issue.location?.snippet ? (
        <pre className="border-destructive/30 bg-muted/60 text-foreground overflow-x-auto rounded-lg border px-2.5 py-1.5 font-mono text-xs">
          {issue.location.line !== undefined ? `Dòng ${issue.location.line}: ` : ''}
          {issue.location.snippet}
        </pre>
      ) : null}
    </Item>
  )
}

export function ImportIssueList({ errors, warnings, onJumpToQuestion }: ImportIssueListProps) {
  const [showAllWarnings, setShowAllWarnings] = React.useState(false)

  if (errors.length === 0 && warnings.length === 0) {
    return null
  }

  const visibleWarnings = warnings.slice(0, INITIAL_VISIBLE_WARNINGS)
  const overflowWarnings = warnings.slice(INITIAL_VISIBLE_WARNINGS)

  return (
    <div className="flex flex-col gap-3">
      {errors.length > 0 ? (
        <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
          <AlertCircleIcon />
          <AlertTitle>Không thể lưu — Phát hiện {errors.length} lỗi bắt buộc cần sửa</AlertTitle>
          <AlertDescription className="mt-1 flex flex-col gap-2">
            <p className="text-destructive/90 text-xs">
              Hãy quay lại bước chỉnh JSON để sửa các lỗi dưới đây (hoặc yêu cầu Gemini xuất lại)
              trước khi lưu bộ đề.
            </p>
            <ItemGroup className="gap-0">
              {errors.map((issue, idx) => (
                <React.Fragment
                  key={`${issue.code}-${issue.questionNumber ?? 'root'}-${issue.optionNumber ?? 0}-${idx}`}
                >
                  {idx > 0 ? <ItemSeparator className="bg-destructive/15 my-0" /> : null}
                  <IssueRow issue={issue} variant="error" onJumpToQuestion={onJumpToQuestion} />
                </React.Fragment>
              ))}
            </ItemGroup>
          </AlertDescription>
        </Alert>
      ) : null}

      {warnings.length > 0 ? (
        <Alert variant="warning">
          <TriangleAlertIcon />
          <AlertTitle>
            {warnings.length} cảnh báo thiếu trường tùy chọn (vẫn cho phép lưu)
          </AlertTitle>
          <AlertDescription className="mt-1 flex flex-col gap-2">
            <p className="text-muted-foreground text-xs">
              Các trường tùy chọn như gợi ý (hint) hoặc giải thích từng phương án có thể bổ sung sau
              khi lưu.
            </p>

            <ItemGroup className="gap-0">
              {visibleWarnings.map((issue, idx) => (
                <React.Fragment
                  key={`${issue.code}-${issue.questionNumber ?? 'root'}-${issue.optionNumber ?? 0}-${idx}`}
                >
                  {idx > 0 ? <ItemSeparator className="my-0" /> : null}
                  <IssueRow issue={issue} variant="warning" onJumpToQuestion={onJumpToQuestion} />
                </React.Fragment>
              ))}
            </ItemGroup>

            {overflowWarnings.length > 0 ? (
              <Collapsible open={showAllWarnings} onOpenChange={setShowAllWarnings}>
                <CollapsibleContent className="flex flex-col gap-0">
                  <Separator />
                  <ItemGroup className="gap-0">
                    {overflowWarnings.map((issue, idx) => (
                      <React.Fragment
                        key={`${issue.code}-${issue.questionNumber ?? 'root'}-${issue.optionNumber ?? 0}-more-${idx}`}
                      >
                        {idx > 0 ? <ItemSeparator className="my-0" /> : null}
                        <IssueRow
                          issue={issue}
                          variant="warning"
                          onJumpToQuestion={onJumpToQuestion}
                        />
                      </React.Fragment>
                    ))}
                  </ItemGroup>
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
                    ? 'Thu gọn danh sách cảnh báo'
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
