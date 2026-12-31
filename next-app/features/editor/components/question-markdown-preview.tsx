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
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Item, ItemActions, ItemContent, ItemGroup, ItemMedia } from '@/components/ui/item'
import { Separator } from '@/components/ui/separator'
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
      <Card size="sm">
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2 text-xs font-semibold tracking-wide uppercase">
            <span className="text-muted-foreground">Nội dung câu hỏi</span>
            <Badge variant="secondary">{getQuestionTypeShortLabel(draft.type)}</Badge>
          </CardTitle>
          <CardAction>
            <Badge variant="outline">
              {isFillBlank
                ? `${draft.options.length} đáp án chấp nhận`
                : `${draft.options.length} phương án`}
            </Badge>
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-col gap-3">
          {hasContent ? (
            <MarkdownContent content={draft.content} />
          ) : (
            <p className="text-muted-foreground text-sm italic">Chưa nhập nội dung câu hỏi.</p>
          )}

          <ZoomableImage src={imageUrl} alt="Hình ảnh minh họa câu hỏi" size="compact" />
        </CardContent>
      </Card>

      {hasHint ? (
        <Alert variant="warning">
          <LightbulbIcon />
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
        <Alert variant="success">
          <CheckCircle2Icon />
          <AlertTitle className="flex flex-wrap items-center justify-between gap-2">
            <span>Đáp án được chấp nhận</span>
            <Badge variant="outline">
              <CaseSensitiveIcon data-icon="inline-start" aria-hidden="true" />
              {draft.caseSensitive ? 'Phân biệt HOA / thường' : 'Không phân biệt HOA / thường'}
            </Badge>
          </AlertTitle>
          <AlertDescription className="flex flex-wrap items-center gap-2 pt-2">
            {draft.options.map((opt, idx) => (
              <Badge
                key={opt.clientKey}
                variant={idx === 0 ? 'success' : 'outline'}
                className="font-mono"
              >
                {opt.text.trim() || `(Trống #${idx + 1})`}
              </Badge>
            ))}
          </AlertDescription>
        </Alert>
      ) : (
        <ItemGroup className="gap-2.5">
          {draft.options.map((option, index) => {
            const letter = getOptionLetter(index)
            const hasText = option.text.trim().length > 0
            const hasOptExplanation = option.explanation.trim().length > 0

            return (
              <Item
                key={option.clientKey}
                variant="outline"
                size="sm"
                className={cn(
                  'flex-col items-stretch gap-2',
                  option.isCorrect ? 'border-success/50 bg-success/10' : 'bg-card',
                )}
              >
                <div className="flex items-start gap-3">
                  <ItemMedia className="mt-0.5">
                    <Badge
                      variant={option.isCorrect ? 'success' : 'outline'}
                      className="size-6 justify-center rounded-lg px-0 font-mono"
                    >
                      {letter}
                    </Badge>
                  </ItemMedia>

                  <ItemContent className="min-w-0">
                    {hasText ? (
                      <MarkdownContent content={option.text} compact />
                    ) : (
                      <p className="text-muted-foreground text-sm italic">
                        Chưa nhập nội dung phương án {letter}.
                      </p>
                    )}
                  </ItemContent>

                  {option.isCorrect ? (
                    <ItemActions className="shrink-0">
                      <Badge variant="success">
                        <CheckCircle2Icon data-icon="inline-start" aria-hidden="true" />
                        Đáp án đúng
                      </Badge>
                    </ItemActions>
                  ) : null}
                </div>

                {hasOptExplanation ? (
                  <>
                    <Separator />
                    <div className="pl-9">
                      <p className="text-muted-foreground mb-1 text-xs font-medium">
                        Giải thích phương án {letter}
                      </p>
                      <MarkdownContent content={option.explanation} compact />
                    </div>
                  </>
                ) : null}
              </Item>
            )
          })}
        </ItemGroup>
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
