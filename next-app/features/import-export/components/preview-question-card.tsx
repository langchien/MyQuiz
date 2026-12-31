'use client'

import {
  AlertCircleIcon,
  BookOpenIcon,
  CaseSensitiveIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  CircleIcon,
  ImageIcon,
  LightbulbIcon,
  TriangleAlertIcon,
} from 'lucide-react'
import { MarkdownContent } from '@/components/markdown-content'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Item, ItemActions, ItemContent, ItemGroup, ItemMedia } from '@/components/ui/item'
import { Separator } from '@/components/ui/separator'
import { ZoomableImage } from '@/components/zoomable-image'
import { getQuestionTypeShortLabel, isSupportedQuestionType } from '@/lib/question-types'
import { cn } from '@/lib/utils'
import type { PreviewQuestionItem } from '../schemas'

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const

function QuestionStatusBadge({ status }: { status: PreviewQuestionItem['status'] }) {
  if (status === 'error') {
    return (
      <Badge variant="destructive">
        <AlertCircleIcon data-icon="inline-start" aria-hidden="true" />
        Có lỗi
      </Badge>
    )
  }
  if (status === 'warning') {
    return (
      <Badge variant="warning">
        <TriangleAlertIcon data-icon="inline-start" aria-hidden="true" />
        Thiếu tùy chọn
      </Badge>
    )
  }
  return (
    <Badge variant="success">
      <CheckCircle2Icon data-icon="inline-start" aria-hidden="true" />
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
        <CardHeader className="gap-2 pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <CardTitle className="text-sm font-semibold">Câu {question.questionNumber}</CardTitle>
            <QuestionStatusBadge status={question.status} />
            <Badge variant="secondary">{typeLabel}</Badge>
            {isFillBlank && question.caseSensitive ? (
              <Badge variant="outline">
                <CaseSensitiveIcon data-icon="inline-start" aria-hidden="true" />
                HOA/thường
              </Badge>
            ) : null}
            {question.hint ? (
              <Badge variant="outline">
                <LightbulbIcon data-icon="inline-start" aria-hidden="true" />
                Có gợi ý
              </Badge>
            ) : null}
            {hasImage ? (
              <Badge variant="outline">
                <ImageIcon data-icon="inline-start" aria-hidden="true" />
                Có ảnh
              </Badge>
            ) : null}
          </div>

          <CardAction>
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
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-col gap-3 pt-0">
          {question.content ? (
            <MarkdownContent content={question.content} />
          ) : (
            <p className="text-destructive text-sm italic">
              (Thiếu nội dung câu hỏi &ldquo;question&rdquo;)
            </p>
          )}

          {question.errors.length > 0 ? (
            <Alert variant="destructive" className="border-destructive/30 bg-destructive/10 py-2.5">
              <AlertCircleIcon />
              <AlertDescription className="text-xs">
                <ul className="flex flex-col gap-1">
                  {question.errors.map((err, idx) => (
                    <li key={`${err.code}-${idx}`}>{err.message}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          ) : null}

          <CollapsibleContent className="flex flex-col gap-3">
            <Separator />

            {isFillBlank ? (
              <Alert variant="success" className="py-2.5">
                <CheckCircle2Icon />
                <AlertTitle className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                  <span>Đáp án chấp nhận</span>
                  <Badge variant="outline">
                    {question.caseSensitive
                      ? 'Phân biệt chữ HOA / thường'
                      : 'Không phân biệt HOA / thường'}
                  </Badge>
                </AlertTitle>
                <AlertDescription className="pt-1.5 text-xs">
                  {question.acceptedAnswers.length === 0 ? (
                    <p className="text-destructive italic">
                      Chưa có đáp án nào trong &ldquo;acceptedAnswers&rdquo;.
                    </p>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {question.acceptedAnswers.map((ans, idx) => (
                        <Badge
                          key={`${ans}-${idx}`}
                          variant={idx === 0 ? 'success' : 'outline'}
                          className="font-mono"
                        >
                          {ans}
                        </Badge>
                      ))}
                    </div>
                  )}
                </AlertDescription>
              </Alert>
            ) : (
              <div className="flex flex-col gap-2">
                {question.options.length === 0 ? (
                  <p className="text-destructive text-xs italic">
                    Không có phương án nào được khai báo.
                  </p>
                ) : (
                  <ItemGroup className="gap-2">
                    {question.options.map((opt) => {
                      const letter = OPTION_LETTERS[opt.optionNumber - 1] ?? String(opt.optionNumber)
                      const isCorrect = opt.isCorrect === true

                      return (
                        <Item
                          key={opt.optionNumber}
                          variant={isCorrect ? 'outline' : 'muted'}
                          size="xs"
                          className={cn(
                            'flex-col items-stretch gap-1 rounded-xl',
                            isCorrect && 'border-success/40 bg-success/10',
                          )}
                        >
                          <div className="flex items-start gap-2">
                            <ItemMedia variant="icon" className="mt-0.5">
                              {isCorrect ? (
                                <CheckCircle2Icon className="text-success" aria-hidden="true" />
                              ) : (
                                <CircleIcon className="text-muted-foreground" aria-hidden="true" />
                              )}
                            </ItemMedia>
                            <span className="text-muted-foreground shrink-0 font-mono text-xs font-semibold">
                              {letter}.
                            </span>
                            <ItemContent className="min-w-0">
                              {opt.text ? (
                                <MarkdownContent content={opt.text} compact />
                              ) : (
                                <span className="text-destructive text-xs italic">
                                  (Thiếu nội dung phương án)
                                </span>
                              )}
                            </ItemContent>
                            {isCorrect ? (
                              <ItemActions className="shrink-0">
                                <Badge variant="success">Đáp án đúng</Badge>
                              </ItemActions>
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
                        </Item>
                      )
                    })}
                  </ItemGroup>
                )}
              </div>
            )}

            {question.hint ? (
              <Alert variant="warning" className="py-2.5">
                <LightbulbIcon />
                <AlertTitle className="text-xs font-medium">Gợi ý (Hint)</AlertTitle>
                <AlertDescription className="text-foreground pt-0.5 text-xs">
                  <MarkdownContent content={question.hint} compact />
                </AlertDescription>
              </Alert>
            ) : null}

            {question.explanation ? (
              <Alert className="bg-muted/40 py-2.5">
                <BookOpenIcon className="text-muted-foreground" />
                <AlertTitle className="text-xs font-medium">Giải thích tổng quát</AlertTitle>
                <AlertDescription className="text-foreground pt-0.5 text-xs">
                  <MarkdownContent content={question.explanation} compact />
                </AlertDescription>
              </Alert>
            ) : null}

            {hasImage ? (
              <Alert className="bg-muted/30">
                <ImageIcon className="text-muted-foreground" />
                <AlertTitle className="text-xs font-medium">
                  Hình ảnh minh họa đi kèm (được giữ nguyên khi lưu)
                </AlertTitle>
                <AlertDescription className="pt-2">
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
                </AlertDescription>
              </Alert>
            ) : null}

            {question.warnings.length > 0 ? (
              <Alert variant="warning" className="py-2.5">
                <TriangleAlertIcon />
                <AlertDescription className="text-foreground text-xs">
                  <ul className="flex flex-col gap-1">
                    {question.warnings.map((warn, idx) => (
                      <li key={`${warn.code}-${idx}`}>{warn.message}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            ) : null}
          </CollapsibleContent>
        </CardContent>
      </Collapsible>
    </Card>
  )
}
