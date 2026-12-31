'use client'

import Link from 'next/link'
import {
  CaseSensitiveIcon,
  CheckCircle2Icon,
  ExternalLinkIcon,
  LightbulbIcon,
  PencilIcon,
  RotateCcwIcon,
} from 'lucide-react'
import { MarkdownContent } from '@/components/markdown-content'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Item, ItemActions, ItemContent, ItemGroup, ItemMedia } from '@/components/ui/item'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import { ZoomableImage } from '@/components/zoomable-image'
import { getOptionLetter } from '@/features/quiz/engine'
import { getQuestionTypeShortLabel } from '@/lib/question-types'
import { cn } from '@/lib/utils'
import type { MistakeItem } from '../schemas'

export interface MistakeRowDetailProps {
  item: MistakeItem
  isMutating: boolean
  onQuickEdit: (item: MistakeItem) => void
  onToggleStatus: (item: MistakeItem) => void
}

const fullDateFormatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '—' : fullDateFormatter.format(date)
}

export function MistakeRowDetail({
  item,
  isMutating,
  onQuickEdit,
  onToggleStatus,
}: MistakeRowDetailProps) {
  const { question } = item
  const hasHint = Boolean(question.hint && question.hint.trim().length > 0)
  const hasGeneralExplanation = Boolean(
    question.explanation && question.explanation.trim().length > 0,
  )
  const hasExplanationImage = Boolean(
    question.explanationImageUrl && question.explanationImageUrl.trim().length > 0,
  )

  return (
    <div className="bg-muted/30 flex flex-col gap-4 rounded-xl p-4 whitespace-normal">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant="outline">{item.folderPath}</Badge>
          <Badge variant="secondary">{item.quizSetTitle}</Badge>
          {item.tags.map((tag) => (
            <Badge key={tag.id} variant="outline" className="text-muted-foreground">
              #{tag.name}
            </Badge>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onQuickEdit(item)}
            disabled={isMutating}
          >
            <PencilIcon data-icon="inline-start" aria-hidden="true" />
            Sửa nhanh
          </Button>
          <Button
            variant="outline"
            size="sm"
            render={<Link href={`/sets/${item.quizSetId}`} />}
            nativeButton={false}
          >
            <ExternalLinkIcon data-icon="inline-start" aria-hidden="true" />
            Mở bộ đề
          </Button>
          <Button
            type="button"
            variant={item.status === 'ACTIVE' ? 'default' : 'secondary'}
            size="sm"
            onClick={() => onToggleStatus(item)}
            disabled={isMutating}
          >
            {isMutating ? (
              <Spinner data-icon="inline-start" />
            ) : item.status === 'ACTIVE' ? (
              <CheckCircle2Icon data-icon="inline-start" aria-hidden="true" />
            ) : (
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
            )}
            {item.status === 'ACTIVE' ? 'Đánh dấu đã thuộc' : 'Đưa lại vào kho'}
          </Button>
        </div>
      </div>

      <Card size="sm" className="shadow-none">
        <CardHeader>
          <CardTitle className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
            Nội dung câu hỏi
          </CardTitle>
          <CardAction>
            <Badge variant="outline">{getQuestionTypeShortLabel(question.type)}</Badge>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <MarkdownContent content={question.content} className="text-sm leading-relaxed" />
          <ZoomableImage src={question.imageUrl} alt="Hình ảnh minh họa câu hỏi" size="compact" />
        </CardContent>
      </Card>

      {question.type === 'FILL_BLANK' ? (
        <Alert variant="success">
          <CheckCircle2Icon />
          <AlertTitle className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium tracking-wide uppercase">
            <span>Đáp án được chấp nhận</span>
            <Badge variant="outline">
              <CaseSensitiveIcon data-icon="inline-start" aria-hidden="true" />
              {question.caseSensitive ? 'Phân biệt HOA / thường' : 'Không phân biệt HOA / thường'}
            </Badge>
          </AlertTitle>
          <AlertDescription className="flex flex-wrap items-center gap-2 pt-2">
            {question.options
              .filter((option) => option.isCorrect)
              .map((option, index) => (
                <Badge
                  key={option.id}
                  variant={index === 0 ? 'success' : 'outline'}
                  className="font-mono"
                >
                  {option.text}
                </Badge>
              ))}
          </AlertDescription>
        </Alert>
      ) : (
        <div className="flex flex-col gap-2">
          <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
            Các phương án &amp; giải thích
          </span>
          <ItemGroup className="gap-2">
            {question.options.map((option, index) => (
              <Item
                key={option.id}
                variant="outline"
                size="xs"
                className={cn(
                  'flex-col items-stretch gap-2 rounded-xl px-3.5 py-2.5 text-sm',
                  option.isCorrect ? 'border-success/40 bg-success/10' : 'bg-background',
                )}
              >
                <div className="flex items-start gap-2.5">
                  <ItemMedia className="mt-0.5">
                    <Badge
                      variant={option.isCorrect ? 'success' : 'outline'}
                      className="font-mono"
                    >
                      {getOptionLetter(index)}
                    </Badge>
                  </ItemMedia>
                  <ItemContent className="min-w-0">
                    <MarkdownContent content={option.text} className="text-sm" />
                  </ItemContent>
                  {option.isCorrect ? (
                    <ItemActions className="shrink-0">
                      <Badge variant="success">Đáp án đúng</Badge>
                    </ItemActions>
                  ) : null}
                </div>

                {option.explanation && option.explanation.trim().length > 0 ? (
                  <>
                    <Separator />
                    <div className="text-muted-foreground text-xs leading-relaxed">
                      <MarkdownContent content={option.explanation} className="text-xs" />
                    </div>
                  </>
                ) : null}
              </Item>
            ))}
          </ItemGroup>
        </div>
      )}

      {hasHint || hasGeneralExplanation || hasExplanationImage ? (
        <div className="grid gap-3 md:grid-cols-2">
          {hasHint ? (
            <Alert variant="warning">
              <LightbulbIcon />
              <AlertTitle className="text-xs font-medium">Gợi ý</AlertTitle>
              <AlertDescription className="text-foreground pt-1 text-xs leading-relaxed">
                <MarkdownContent content={question.hint!} className="text-xs leading-relaxed" />
              </AlertDescription>
            </Alert>
          ) : null}

          {hasGeneralExplanation || hasExplanationImage ? (
            <Card size="sm" className="shadow-none">
              <CardHeader className="pb-1">
                <CardTitle className="text-muted-foreground text-xs font-medium">
                  Giải thích chung
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-2.5">
                {hasGeneralExplanation ? (
                  <MarkdownContent
                    content={question.explanation!}
                    className="text-xs leading-relaxed"
                  />
                ) : null}
                <ZoomableImage
                  src={question.explanationImageUrl}
                  alt="Hình ảnh minh họa giải thích"
                  size="compact"
                />
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}

      <Separator />

      <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <span>Sai lần đầu: {formatDate(item.firstWrongAtIso)}</span>
        <span>Sai gần nhất: {formatDate(item.lastWrongAtIso)}</span>
        {item.status === 'RESOLVED' ? (
          <span>
            Đã thuộc lúc: {formatDate(item.resolvedAtIso)} (
            {item.resolvedReason === 'AUTO_CORRECT' ? 'Tự gỡ khi làm đúng' : 'Đánh dấu thủ công'})
          </span>
        ) : null}
      </div>
    </div>
  )
}
