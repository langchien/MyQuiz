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
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from '@/components/ui/item'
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
    <Item variant="muted" size="xs" className="border-border justify-center border p-3 text-center">
      <ItemContent className="items-center gap-0.5">
        <ItemDescription className="text-center text-xs">{label}</ItemDescription>
        <ItemTitle className="text-2xl font-semibold tabular-nums">{value}</ItemTitle>
      </ItemContent>
    </Item>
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
        <CardTitle className="text-base">Kết quả khớp bộ lọc</CardTitle>
        <CardDescription className="truncate">{preview.sourceTitle}</CardDescription>
        {loading ? (
          <CardAction>
            <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <Spinner />
              Đang tính…
            </span>
          </CardAction>
        ) : null}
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
          <Alert variant="warning">
            <AlertTriangleIcon />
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
          <Alert variant="info">
            <AlertTriangleIcon />
            <AlertTitle>Giới hạn {MAX_CUSTOM_PRACTICE_QUESTIONS} câu mỗi phiên</AlertTitle>
            <AlertDescription>
              Nguồn có {preview.totalValidQuestionCount} câu; phiên sẽ rút ngẫu nhiên tối đa{' '}
              {MAX_CUSTOM_PRACTICE_QUESTIONS} câu.
            </AlertDescription>
          </Alert>
        ) : null}

        {preview.skippedInvalidQuestionCount > 0 ? (
          <Alert variant="warning">
            <AlertTriangleIcon />
            <AlertTitle>Một số câu hỏi được tạm bỏ qua</AlertTitle>
            <AlertDescription>
              Có {preview.skippedInvalidQuestionCount} câu chưa đủ điều kiện hợp lệ theo dạng bài
              nên không được tính.
            </AlertDescription>
          </Alert>
        ) : null}

        {preview.matchingQuizSetCount === 0 && !preview.folderMissing ? (
          <Empty className="border-border border py-8">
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
              Hãy thêm câu hỏi hoặc bổ sung đủ phương án / đáp án hợp lệ cho các bộ đề bên dưới
              trước khi bắt đầu luyện tập.
            </AlertDescription>
          </Alert>
        ) : null}

        {listedSets.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <ItemGroup className="gap-1.5" aria-label="Các bộ đề sẽ góp câu hỏi">
              {listedSets.map((quizSet) => (
                <Item key={quizSet.id} variant="outline" size="xs" className="rounded-xl px-3 py-2">
                  <ItemMedia variant="icon" className="text-muted-foreground">
                    <FileTextIcon aria-hidden="true" />
                  </ItemMedia>
                  <ItemContent className="min-w-0 gap-0">
                    <ItemTitle className="w-full">
                      <span className="truncate">{quizSet.title}</span>
                    </ItemTitle>
                    <ItemDescription className="line-clamp-1 text-xs">
                      {quizSet.folderPath}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions className="shrink-0">
                    <Badge variant="outline" className="tabular-nums">
                      {quizSet.validQuestionCount} câu
                    </Badge>
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
            {hiddenSetCount > 0 ? (
              <p className="text-muted-foreground px-1 text-xs">
                và {hiddenSetCount} bộ đề khác…
              </p>
            ) : null}
          </div>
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
