'use client'

import {
  AlertTriangleIcon,
  BookOpenIcon,
  CaseSensitiveIcon,
  CheckCircle2Icon,
  LightbulbIcon,
} from 'lucide-react'
import { MarkdownContent } from '@/components/markdown-content'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { ZoomableImage } from '@/components/zoomable-image'
import { getQuestionTypeShortLabel, MIN_MULTIPLE_CHOICE_CORRECT } from '@/lib/question-types'
import { cn } from '@/lib/utils'
import type { QuestionDraft } from '../reorder'

export interface QuestionMarkdownPreviewProps {
  draft: QuestionDraft
  imageUrl?: string | null
  explanationImageUrl?: string | null
}

function getOptionLetter(index: number): string {
  return String.fromCharCode(65 + index)
}

export function QuestionMarkdownPreview({
  draft,
  imageUrl = null,
  explanationImageUrl = null,
}: QuestionMarkdownPreviewProps) {
  const hasContent = draft.content.trim().length > 0
  const hasHint = draft.hint.trim().length > 0
  const hasExplanation = draft.explanation.trim().length > 0
  const correctCount = draft.options.filter((opt) => opt.isCorrect).length
  const isFillBlank = draft.type === 'FILL_BLANK'

  const answerRequirementAlert = (() => {
    if (isFillBlank) {
      const hasNonEmpty = draft.options.some((opt) => opt.text.trim().length > 0)
      return hasNonEmpty
        ? null
        : 'Hãy quay lại tab Chỉnh sửa và nhập ít nhất 1 đáp án được chấp nhận.'
    }
    if (draft.type === 'MULTIPLE_CHOICE') {
      return correctCount >= MIN_MULTIPLE_CHOICE_CORRECT
        ? null
        : `Hãy quay lại tab Chỉnh sửa và chọn ít nhất ${MIN_MULTIPLE_CHOICE_CORRECT} đáp án đúng (hiện có ${correctCount}).`
    }
    return correctCount === 1
      ? null
      : 'Hãy quay lại tab Chỉnh sửa và đánh dấu đúng 1 phương án là đáp án đúng.'
  })()

  return (
    <div className="flex flex-col gap-4">
      <div className="border-border bg-card flex flex-col gap-3 rounded-2xl border p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
              Nội dung câu hỏi
            </span>
            <Badge variant="secondary">{getQuestionTypeShortLabel(draft.type)}</Badge>
          </div>
          <Badge variant="outline">
            {isFillBlank
              ? `${draft.options.length} đáp án chấp nhận`
              : `${draft.options.length} phương án`}
          </Badge>
        </div>

        {hasContent ? (
          <MarkdownContent content={draft.content} />
        ) : (
          <p className="text-muted-foreground text-sm italic">Chưa nhập nội dung câu hỏi.</p>
        )}

        <ZoomableImage src={imageUrl} alt="Hình ảnh minh họa câu hỏi" size="compact" />
      </div>

      {hasHint ? (
        <Alert className="border-warning/40 bg-warning/10">
          <LightbulbIcon className="text-warning" />
          <AlertTitle>Gợi ý</AlertTitle>
          <AlertDescription className="text-foreground pt-1">
            <MarkdownContent content={draft.hint} compact />
          </AlertDescription>
        </Alert>
      ) : null}

      {answerRequirementAlert ? (
        <Alert variant="destructive">
          <AlertTriangleIcon />
          <AlertTitle>Chưa đủ đáp án hợp lệ</AlertTitle>
          <AlertDescription>{answerRequirementAlert}</AlertDescription>
        </Alert>
      ) : null}

      {isFillBlank ? (
        <div className="border-success/40 bg-success/10 flex flex-col gap-2.5 rounded-2xl border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-success flex items-center gap-1.5 text-xs font-semibold">
              <CheckCircle2Icon className="size-4" aria-hidden="true" />
              Đáp án được chấp nhận
            </span>
            <Badge variant="outline" className="gap-1 text-xs">
              <CaseSensitiveIcon className="size-3.5" aria-hidden="true" />
              {draft.caseSensitive ? 'Phân biệt HOA / thường' : 'Không phân biệt HOA / thường'}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {draft.options.map((opt, idx) => (
              <Badge
                key={opt.clientKey}
                variant={idx === 0 ? 'default' : 'outline'}
                className={cn(
                  'font-mono text-xs',
                  idx === 0 && 'bg-success text-success-foreground border-transparent',
                )}
              >
                {opt.text.trim() || `(Trống #${idx + 1})`}
              </Badge>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {draft.options.map((option, index) => {
            const letter = getOptionLetter(index)
            const hasText = option.text.trim().length > 0
            const hasOptExplanation = option.explanation.trim().length > 0

            return (
              <div
                key={option.clientKey}
                className={cn(
                  'flex flex-col gap-2 rounded-2xl border p-3.5 transition-colors',
                  option.isCorrect ? 'border-success/50 bg-success/10' : 'border-border bg-card',
                )}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={cn(
                      'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-semibold',
                      option.isCorrect
                        ? 'border-success/40 bg-success text-success-foreground'
                        : 'border-border bg-muted text-muted-foreground',
                    )}
                  >
                    {letter}
                  </span>

                  <div className="min-w-0 flex-1">
                    {hasText ? (
                      <MarkdownContent content={option.text} compact />
                    ) : (
                      <p className="text-muted-foreground text-sm italic">
                        Chưa nhập nội dung phương án {letter}.
                      </p>
                    )}
                  </div>

                  {option.isCorrect ? (
                    <Badge className="bg-success/15 text-success border-success/30 shrink-0 border">
                      <CheckCircle2Icon data-icon="inline-start" aria-hidden="true" />
                      Đáp án đúng
                    </Badge>
                  ) : null}
                </div>

                {hasOptExplanation ? (
                  <div className="border-border/70 border-t pt-2 pl-9">
                    <p className="text-muted-foreground mb-1 text-xs font-medium">
                      Giải thích phương án {letter}
                    </p>
                    <MarkdownContent content={option.explanation} compact />
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      )}

      {hasExplanation || explanationImageUrl ? (
        <Alert className="border-brand-border bg-brand-soft/55">
          <BookOpenIcon className="text-brand" />
          <AlertTitle>Kiến thức cốt lõi / Giải thích chung</AlertTitle>
          <AlertDescription className="text-foreground flex flex-col gap-3 pt-1">
            {hasExplanation ? <MarkdownContent content={draft.explanation} compact /> : null}
            <ZoomableImage
              src={explanationImageUrl}
              alt="Hình ảnh minh họa giải thích"
              size="compact"
            />
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  )
}
