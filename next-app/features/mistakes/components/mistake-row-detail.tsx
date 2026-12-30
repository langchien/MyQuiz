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
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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

      <div className="border-border bg-card flex flex-col gap-3 rounded-xl border p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
            Nội dung câu hỏi
          </span>
          <Badge variant="outline" className="text-xs">
            {getQuestionTypeShortLabel(question.type)}
          </Badge>
        </div>
        <MarkdownContent content={question.content} className="text-sm leading-relaxed" />
        <ZoomableImage src={question.imageUrl} alt="Hình ảnh minh họa câu hỏi" size="compact" />
      </div>

      {question.type === 'FILL_BLANK' ? (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              Đáp án được chấp nhận
            </span>
            <Badge variant="outline" className="gap-1 text-xs">
              <CaseSensitiveIcon className="size-3.5" aria-hidden="true" />
              {question.caseSensitive ? 'Phân biệt HOA / thường' : 'Không phân biệt HOA / thường'}
            </Badge>
          </div>
          <div className="border-success/40 bg-success/10 flex flex-wrap items-center gap-2 rounded-xl border px-3.5 py-3">
            {question.options
              .filter((option) => option.isCorrect)
              .map((option, index) => (
                <Badge
                  key={option.id}
                  variant={index === 0 ? 'default' : 'outline'}
                  className={cn(
                    'font-mono text-xs',
                    index === 0 && 'bg-success text-success-foreground border-transparent',
                  )}
                >
                  {option.text}
                </Badge>
              ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
            Các phương án &amp; giải thích
          </span>
          <div className="flex flex-col gap-2">
            {question.options.map((option, index) => (
              <div
                key={option.id}
                className={cn(
                  'flex flex-col gap-1.5 rounded-xl border px-3.5 py-2.5 text-sm',
                  option.isCorrect
                    ? 'border-success/40 bg-success/10'
                    : 'border-border bg-background',
                )}
              >
                <div className="flex items-start gap-2.5">
                  <Badge
                    variant={option.isCorrect ? 'default' : 'outline'}
                    className={cn(
                      'mt-0.5 shrink-0 font-mono',
                      option.isCorrect && 'bg-success text-success-foreground border-transparent',
                    )}
                  >
                    {getOptionLetter(index)}
                  </Badge>
                  <div className="min-w-0 flex-1">
                    <MarkdownContent content={option.text} className="text-sm" />
                  </div>
                  {option.isCorrect ? (
                    <Badge
                      variant="secondary"
                      className="bg-success/15 text-success shrink-0 text-xs"
                    >
                      Đáp án đúng
                    </Badge>
                  ) : null}
                </div>

                {option.explanation && option.explanation.trim().length > 0 ? (
                  <div className="border-border/60 text-muted-foreground mt-1 border-t pt-1.5 text-xs leading-relaxed">
                    <MarkdownContent content={option.explanation} className="text-xs" />
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      )}

      {hasHint || hasGeneralExplanation || hasExplanationImage ? (
        <div className="grid gap-3 md:grid-cols-2">
          {hasHint ? (
            <div className="border-warning/30 bg-warning/10 flex flex-col gap-1.5 rounded-xl border p-3.5">
              <div className="text-warning flex items-center gap-1.5 text-xs font-medium">
                <LightbulbIcon className="size-3.5" aria-hidden="true" />
                <span>Gợi ý</span>
              </div>
              <MarkdownContent content={question.hint!} className="text-xs leading-relaxed" />
            </div>
          ) : null}

          {hasGeneralExplanation || hasExplanationImage ? (
            <div className="border-border bg-card flex flex-col gap-2.5 rounded-xl border p-3.5">
              <span className="text-muted-foreground text-xs font-medium">Giải thích chung</span>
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
            </div>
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
