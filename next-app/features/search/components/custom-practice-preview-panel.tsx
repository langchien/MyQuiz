'use client'

import {
  AlertCircleIcon,
  AlertTriangleIcon,
  FileTextIcon,
  FilterXIcon,
  PlayIcon,
} from 'lucide-react'
import Link from 'next/link'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Spinner } from '@/components/ui/spinner'
import type { ResolvedLimit } from '../custom-practice'
import { MAX_CUSTOM_PRACTICE_QUESTIONS, type CustomPracticePreviewData } from '../schemas'

const MAX_LISTED_SETS = 8

export interface CustomPracticePreviewPanelProps {
  preview: CustomPracticePreviewData
  loading: boolean
  error: string | null
  resolvedLimit: ResolvedLimit
  /** `null` khi chưa thể bắt đầu (0 câu hợp lệ hoặc số câu tùy chỉnh sai). */
  startHref: string | null
}

function StatCell({ label, value }: { label: string; value: number }) {
  return (
    <div className="border-border bg-muted/20 flex flex-col gap-0.5 rounded-2xl border p-3 text-center">
      <span className="text-muted-foreground text-xs">{label}</span>
      <span className="text-2xl font-semibold tabular-nums">{value}</span>
    </div>
  )
}

export function CustomPracticePreviewPanel({
  preview,
  loading,
  error,
  resolvedLimit,
  startHref,
}: CustomPracticePreviewPanelProps) {
  const listedSets = preview.matchingQuizSets.slice(0, MAX_LISTED_SETS)
  const hiddenSetCount = preview.matchingQuizSets.length - listedSets.length
  const exceedsCap =
    resolvedLimit.limit === null && preview.totalValidQuestionCount > MAX_CUSTOM_PRACTICE_QUESTIONS

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base">Kết quả khớp bộ lọc</CardTitle>
          {loading ? (
            <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <Spinner className="size-3.5" />
              Đang tính…
            </span>
          ) : null}
        </div>
        <CardDescription className="truncate">{preview.sourceTitle}</CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4" aria-busy={loading}>
        {error ? (
          <Alert variant="destructive">
            <AlertCircleIcon />
            <AlertTitle>Không tính được số câu khớp</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {preview.folderMissing ? (
          <Alert variant="destructive">
            <AlertCircleIcon />
            <AlertTitle>Thư mục đã chọn không còn tồn tại</AlertTitle>
            <AlertDescription>Hãy chọn lại thư mục hoặc chuyển về toàn bộ kho đề.</AlertDescription>
          </Alert>
        ) : null}

        {preview.missingTagIds.length > 0 ? (
          <Alert className="border-warning/40 bg-warning/10">
            <AlertTriangleIcon className="text-warning" />
            <AlertTitle>Một số Tag đã bị xóa</AlertTitle>
            <AlertDescription>
              {preview.missingTagIds.length} Tag trong bộ lọc không còn tồn tại và đã được bỏ qua.
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="grid grid-cols-3 gap-2.5">
          <StatCell label="Bộ đề khớp" value={preview.matchingQuizSetCount} />
          <StatCell label="Câu hợp lệ" value={preview.totalValidQuestionCount} />
          <StatCell label="Sẽ luyện" value={resolvedLimit.sessionCount} />
        </div>

        {exceedsCap ? (
          <Alert>
            <AlertTriangleIcon />
            <AlertTitle>Giới hạn {MAX_CUSTOM_PRACTICE_QUESTIONS} câu mỗi phiên</AlertTitle>
            <AlertDescription>
              Nguồn có {preview.totalValidQuestionCount} câu; phiên sẽ rút ngẫu nhiên tối đa{' '}
              {MAX_CUSTOM_PRACTICE_QUESTIONS} câu.
            </AlertDescription>
          </Alert>
        ) : null}

        {preview.skippedInvalidQuestionCount > 0 ? (
          <Alert className="border-warning/40 bg-warning/10">
            <AlertTriangleIcon className="text-warning" />
            <AlertTitle>Một số câu hỏi được tạm bỏ qua</AlertTitle>
            <AlertDescription>
              Có {preview.skippedInvalidQuestionCount} câu chưa hợp lệ (cần tối thiểu 2 phương án và
              đúng 1 đáp án đúng) nên không được tính.
            </AlertDescription>
          </Alert>
        ) : null}

        {preview.matchingQuizSetCount === 0 && !preview.folderMissing ? (
          <Empty className="border-border border border-dashed py-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FilterXIcon />
              </EmptyMedia>
              <EmptyTitle>Chưa có bộ đề nào khớp</EmptyTitle>
              <EmptyDescription>
                Thử mở rộng thư mục, bỏ bớt Tag hoặc chuyển sang chế độ khớp bất kỳ Tag nào.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : null}

        {preview.matchingQuizSetCount > 0 && preview.totalValidQuestionCount === 0 ? (
          <Alert>
            <AlertCircleIcon />
            <AlertTitle>Các bộ đề khớp chưa có câu hỏi hợp lệ</AlertTitle>
            <AlertDescription>
              Hãy thêm câu hỏi hoặc bổ sung đủ phương án và 1 đáp án đúng cho các bộ đề bên dưới
              trước khi bắt đầu luyện tập.
            </AlertDescription>
          </Alert>
        ) : null}

        {listedSets.length > 0 ? (
          <ul className="flex flex-col gap-1.5" aria-label="Các bộ đề sẽ góp câu hỏi">
            {listedSets.map((quizSet) => (
              <li
                key={quizSet.id}
                className="border-border flex items-center justify-between gap-3 rounded-xl border px-3 py-2"
              >
                <div className="flex min-w-0 flex-col">
                  <span className="flex items-center gap-1.5 text-sm font-medium">
                    <FileTextIcon
                      className="text-muted-foreground size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate">{quizSet.title}</span>
                  </span>
                  <span className="text-muted-foreground truncate text-xs">
                    {quizSet.folderPath}
                  </span>
                </div>
                <Badge variant="outline" className="shrink-0 tabular-nums">
                  {quizSet.validQuestionCount} câu
                </Badge>
              </li>
            ))}
            {hiddenSetCount > 0 ? (
              <li className="text-muted-foreground px-1 text-xs">
                và {hiddenSetCount} bộ đề khác…
              </li>
            ) : null}
          </ul>
        ) : null}
      </CardContent>

      <CardFooter className="border-border border-t">
        {startHref ? (
          <Button
            size="lg"
            className="w-full"
            render={<Link href={startHref} />}
            nativeButton={false}
          >
            <PlayIcon data-icon="inline-start" aria-hidden="true" />
            Bắt đầu làm bài tổng hợp ({resolvedLimit.sessionCount} câu)
          </Button>
        ) : (
          <Button size="lg" className="w-full" disabled>
            <PlayIcon data-icon="inline-start" aria-hidden="true" />
            Bắt đầu làm bài tổng hợp
          </Button>
        )}
      </CardFooter>
    </Card>
  )
}
