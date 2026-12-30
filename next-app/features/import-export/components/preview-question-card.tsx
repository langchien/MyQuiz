'use client'

import {
  AlertCircleIcon,
  CaseSensitiveIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  CircleIcon,
  ImageIcon,
  LightbulbIcon,
  TriangleAlertIcon,
} from 'lucide-react'
import { MarkdownContent } from '@/components/markdown-content'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { ZoomableImage } from '@/components/zoomable-image'
import { getQuestionTypeShortLabel, isSupportedQuestionType } from '@/lib/question-types'
import { cn } from '@/lib/utils'
import type { PreviewQuestionItem } from '../schemas'

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const

function QuestionStatusBadge({ status }: { status: PreviewQuestionItem['status'] }) {
  if (status === 'error') {
    return (
      <Badge variant="destructive" className="gap-1">
        <AlertCircleIcon aria-hidden="true" />
        Có lỗi
      </Badge>
    )
  }
  if (status === 'warning') {
    return (
      <Badge variant="outline" className="border-warning/50 text-warning gap-1">
        <TriangleAlertIcon aria-hidden="true" />
        Thiếu tùy chọn
      </Badge>
    )
  }
  return (
    <Badge variant="outline" className="border-success/40 text-success gap-1">
      <CheckCircle2Icon aria-hidden="true" />
      Đạt chuẩn
    </Badge>
  )
}

export interface PreviewQuestionCardProps {
  question: PreviewQuestionItem
  isExpanded: boolean
  onToggle: () => void
}

export function PreviewQuestionCard({ question, isExpanded, onToggle }: PreviewQuestionCardProps) {
  const hasImage = Boolean(question.imageUrl || question.explanationImageUrl)
  const isFillBlank = question.type === 'FILL_BLANK'
  const typeLabel = isSupportedQuestionType(question.type)
    ? getQuestionTypeShortLabel(question.type)
    : question.type

  return (
    <Card
      id={`preview-question-${question.questionNumber}`}
      className={cn(
        'transition-colors',
        question.status === 'error' && 'border-destructive/50',
        question.status === 'warning' && 'border-warning/40',
      )}
    >
      <Collapsible open={isExpanded} onOpenChange={onToggle}>
        <CardHeader className="flex flex-col gap-2 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <CardTitle className="text-sm font-semibold">Câu {question.questionNumber}</CardTitle>
              <QuestionStatusBadge status={question.status} />
              <Badge variant="secondary">{typeLabel}</Badge>
              {isFillBlank && question.caseSensitive ? (
                <Badge variant="outline" className="gap-1">
                  <CaseSensitiveIcon aria-hidden="true" />
                  HOA/thường
                </Badge>
              ) : null}
              {question.hint ? (
                <Badge variant="outline" className="gap-1">
                  <LightbulbIcon aria-hidden="true" />
                  Có gợi ý
                </Badge>
              ) : null}
              {hasImage ? (
                <Badge variant="outline" className="gap-1">
                  <ImageIcon aria-hidden="true" />
                  Có ảnh
                </Badge>
              ) : null}
            </div>

            <CollapsibleTrigger render={<Button type="button" variant="ghost" size="xs" />}>
              <ChevronDownIcon
                data-icon="inline-start"
                className={cn('transition-transform duration-150', isExpanded && 'rotate-180')}
                aria-hidden="true"
              />
              {isExpanded
                ? 'Thu gọn'
                : isFillBlank
                  ? `Chi tiết (${question.acceptedAnswers.length} ĐA)`
                  : `Chi tiết (${question.options.length} PA)`}
            </CollapsibleTrigger>
          </div>

          {question.content ? (
            <MarkdownContent content={question.content} />
          ) : (
            <p className="text-destructive text-sm italic">
              (Thiếu nội dung câu hỏi &ldquo;question&rdquo;)
            </p>
          )}

          {question.errors.length > 0 ? (
            <ul className="bg-destructive/10 text-destructive flex flex-col gap-1 rounded-xl px-3 py-2 text-xs">
              {question.errors.map((err, idx) => (
                <li key={`${err.code}-${idx}`} className="flex items-start gap-1.5">
                  <AlertCircleIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  <span>{err.message}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </CardHeader>

        <CollapsibleContent>
          <CardContent className="border-border flex flex-col gap-3 border-t pt-3">
            {isFillBlank ? (
              <div className="border-success/40 bg-success/10 flex flex-col gap-2 rounded-xl border px-3 py-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-success flex items-center gap-1.5 font-semibold">
                    <CheckCircle2Icon className="size-3.5" aria-hidden="true" />
                    Đáp án chấp nhận
                  </span>
                  <Badge variant="outline" className="text-[11px]">
                    {question.caseSensitive
                      ? 'Phân biệt chữ HOA / thường'
                      : 'Không phân biệt HOA / thường'}
                  </Badge>
                </div>
                {question.acceptedAnswers.length === 0 ? (
                  <p className="text-destructive italic">
                    Chưa có đáp án nào trong &ldquo;acceptedAnswers&rdquo;.
                  </p>
                ) : (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {question.acceptedAnswers.map((ans, idx) => (
                      <Badge
                        key={`${ans}-${idx}`}
                        variant={idx === 0 ? 'default' : 'outline'}
                        className={cn(
                          'font-mono text-xs',
                          idx === 0 && 'bg-success text-success-foreground border-transparent',
                        )}
                      >
                        {ans}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {question.options.length === 0 ? (
                  <p className="text-destructive text-xs italic">
                    Không có phương án nào được khai báo.
                  </p>
                ) : (
                  question.options.map((opt) => {
                    const letter = OPTION_LETTERS[opt.optionNumber - 1] ?? String(opt.optionNumber)
                    const isCorrect = opt.isCorrect === true

                    return (
                      <div
                        key={opt.optionNumber}
                        className={cn(
                          'flex flex-col gap-1 rounded-xl border px-3 py-2',
                          isCorrect
                            ? 'border-success/40 bg-success/10'
                            : 'border-border bg-muted/25',
                        )}
                      >
                        <div className="flex items-start gap-2">
                          {isCorrect ? (
                            <CheckCircle2Icon
                              className="text-success mt-0.5 size-4 shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <CircleIcon
                              className="text-muted-foreground mt-0.5 size-4 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <span className="text-muted-foreground shrink-0 font-mono text-xs font-semibold">
                            {letter}.
                          </span>
                          <div className="min-w-0 flex-1">
                            {opt.text ? (
                              <MarkdownContent content={opt.text} compact />
                            ) : (
                              <span className="text-destructive text-xs italic">
                                (Thiếu nội dung phương án)
                              </span>
                            )}
                          </div>
                          {isCorrect ? (
                            <Badge
                              variant="outline"
                              className="border-success/40 text-success shrink-0"
                            >
                              Đáp án đúng
                            </Badge>
                          ) : null}
                        </div>

                        <div className="text-muted-foreground pl-6 text-xs">
                          {opt.explanation ? (
                            <MarkdownContent
                              content={opt.explanation}
                              compact
                              className="text-muted-foreground text-xs"
                            />
                          ) : (
                            <span className="italic">
                              Chưa có giải thích riêng cho phương án này.
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            )}

            {question.hint ? (
              <div className="border-border bg-muted/40 flex flex-col gap-1 rounded-xl border px-3 py-2 text-xs">
                <span className="text-muted-foreground flex items-center gap-1.5 font-medium">
                  <LightbulbIcon className="size-3.5" aria-hidden="true" />
                  Gợi ý (Hint)
                </span>
                <MarkdownContent content={question.hint} compact />
              </div>
            ) : null}

            {question.explanation ? (
              <div className="border-border bg-muted/40 flex flex-col gap-1 rounded-xl border px-3 py-2 text-xs">
                <span className="text-muted-foreground font-medium">Giải thích tổng quát</span>
                <MarkdownContent content={question.explanation} compact />
              </div>
            ) : null}

            {hasImage ? (
              <div className="border-border bg-muted/30 flex flex-col gap-3 rounded-xl border p-3 text-xs">
                <span className="text-muted-foreground flex items-center gap-1.5 font-medium">
                  <ImageIcon className="size-3.5" aria-hidden="true" />
                  Hình ảnh minh họa đi kèm (được giữ nguyên khi lưu)
                </span>
                <div className="grid gap-3 md:grid-cols-2">
                  {question.imageUrl ? (
                    <ZoomableImage
                      src={question.imageUrl}
                      alt={`Hình ảnh minh họa câu ${question.questionNumber}`}
                      title={`Ảnh câu hỏi #${question.questionNumber}`}
                      caption={`Ảnh câu hỏi · ${question.imageUrl}`}
                      size="compact"
                    />
                  ) : null}
                  {question.explanationImageUrl ? (
                    <ZoomableImage
                      src={question.explanationImageUrl}
                      alt={`Hình ảnh minh họa giải thích câu ${question.questionNumber}`}
                      title={`Ảnh giải thích #${question.questionNumber}`}
                      caption={`Ảnh giải thích · ${question.explanationImageUrl}`}
                      size="compact"
                    />
                  ) : null}
                </div>
              </div>
            ) : null}

            {question.warnings.length > 0 ? (
              <ul className="bg-warning/10 text-foreground flex flex-col gap-1 rounded-xl px-3 py-2 text-xs">
                {question.warnings.map((warn, idx) => (
                  <li key={`${warn.code}-${idx}`} className="flex items-start gap-1.5">
                    <TriangleAlertIcon
                      className="text-warning mt-0.5 size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{warn.message}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  )
}
