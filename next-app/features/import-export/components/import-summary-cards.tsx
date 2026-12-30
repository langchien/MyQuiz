'use client'

import { AlertCircleIcon, CheckCircle2Icon, TriangleAlertIcon } from 'lucide-react'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { QuizImportValidationSummary } from '@/lib/quiz-json-schema'

export interface ImportSummaryCardsProps {
  summary: QuizImportValidationSummary
}

export function ImportSummaryCards({ summary }: ImportSummaryCardsProps) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Tổng số câu</CardDescription>
          <CardTitle className="text-2xl">{summary.totalQuestions}</CardTitle>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Câu hợp lệ</CardDescription>
          <CardTitle className="text-success flex items-center gap-1.5 text-2xl">
            <CheckCircle2Icon className="size-5 shrink-0" aria-hidden="true" />
            <span>{summary.validQuestions}</span>
          </CardTitle>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Lỗi bắt buộc</CardDescription>
          <CardTitle
            className={
              summary.errorCount > 0
                ? 'text-destructive flex items-center gap-1.5 text-2xl'
                : 'text-muted-foreground text-2xl'
            }
          >
            {summary.errorCount > 0 ? (
              <AlertCircleIcon className="size-5 shrink-0" aria-hidden="true" />
            ) : null}
            <span>{summary.errorCount}</span>
          </CardTitle>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Cảnh báo tùy chọn</CardDescription>
          <CardTitle
            className={
              summary.warningCount > 0
                ? 'text-warning flex items-center gap-1.5 text-2xl'
                : 'text-muted-foreground text-2xl'
            }
          >
            {summary.warningCount > 0 ? (
              <TriangleAlertIcon className="size-5 shrink-0" aria-hidden="true" />
            ) : null}
            <span>{summary.warningCount}</span>
          </CardTitle>
        </CardHeader>
      </Card>
    </div>
  )
}
