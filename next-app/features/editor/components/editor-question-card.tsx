'use client'

import * as React from 'react'
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BookOpenIcon,
  CaseSensitiveIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  CornerDownLeftIcon,
  HistoryIcon,
  ImageIcon,
  LightbulbIcon,
  PencilIcon,
  Trash2Icon,
} from 'lucide-react'
import { MarkdownContent } from '@/components/markdown-content'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import { ZoomableImage } from '@/components/zoomable-image'
import { getQuestionTypeShortLabel } from '@/lib/question-types'
import { cn } from '@/lib/utils'
import type { EditableQuestion } from '../schemas'

export interface EditorQuestionCardProps {
  question: EditableQuestion
  index: number
  total: number
  isReordering: boolean
  onMoveToIndex: (fromIndex: number, toIndex: number) => void
  onEdit: (question: EditableQuestion) => void
  onDelete: (question: EditableQuestion, questionNumber: number) => void
}

function getOptionLetter(index: number): string {
  return String.fromCharCode(65 + index)
}

export function EditorQuestionCard({
  question,
  index,
  total,
  isReordering,
  onMoveToIndex,
  onEdit,
  onDelete,
}: EditorQuestionCardProps) {
  const [optionsExpanded, setOptionsExpanded] = React.useState(false)
  const [editingPosition, setEditingPosition] = React.useState<{
    baseIndex: number
    value: string
  } | null>(null)

  const questionNumber = index + 1
  const positionInputValue =
    editingPosition && editingPosition.baseIndex === index
      ? editingPosition.value
      : String(questionNumber)

  const isFillBlank = question.type === 'FILL_BLANK'
  const correctEntries = question.options
    .map((opt, optIdx) => ({ opt, letter: getOptionLetter(optIdx) }))
    .filter((entry) => entry.opt.isCorrect)
  const hasImage = Boolean(question.imageUrl || question.explanationImageUrl)

  const commitPositionMove = () => {
    if (isReordering || total <= 1) {
      setEditingPosition(null)
      return
    }
    const parsed = Number.parseInt(positionInputValue, 10)
    setEditingPosition(null)
    if (!Number.isFinite(parsed)) {
      return
    }
    const clampedPosition = Math.max(1, Math.min(total, parsed))
    const targetIndex = clampedPosition - 1
    if (targetIndex === index) {
      return
    }
    onMoveToIndex(index, targetIndex)
  }

  const handlePositionFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    commitPositionMove()
  }

  const isPositionDraftChanged =
    editingPosition !== null &&
    editingPosition.baseIndex === index &&
    editingPosition.value.trim() !== '' &&
    Number.parseInt(editingPosition.value, 10) !== questionNumber

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="secondary" className="font-semibold tabular-nums">
              Câu {questionNumber}
            </Badge>
            <Badge variant="outline">{getQuestionTypeShortLabel(question.type)}</Badge>
            <Badge variant="outline">
              {isFillBlank
                ? `${question.options.length} đáp án chấp nhận`
                : `${question.options.length} phương án`}
            </Badge>
            {isFillBlank && question.caseSensitive ? (
              <Badge variant="outline">
                <CaseSensitiveIcon data-icon="inline-start" aria-hidden="true" />
                HOA/thường
              </Badge>
            ) : null}
            {question.hint ? (
              <Badge variant="secondary">
                <LightbulbIcon data-icon="inline-start" aria-hidden="true" />
                Có gợi ý
              </Badge>
            ) : null}
            {question.explanation ? (
              <Badge variant="secondary">
                <BookOpenIcon data-icon="inline-start" aria-hidden="true" />
                Có giải thích
              </Badge>
            ) : null}
            {hasImage ? (
              <Badge variant="outline">
                <ImageIcon data-icon="inline-start" aria-hidden="true" />
                Có ảnh
              </Badge>
            ) : null}
            {question.attemptAnswerCount > 0 ? (
              <Badge variant="outline">
                <HistoryIcon data-icon="inline-start" aria-hidden="true" />
                {question.attemptAnswerCount} lượt lịch sử
              </Badge>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {total > 1 ? (
              <form
                onSubmit={handlePositionFormSubmit}
                noValidate
                className="border-border bg-muted/40 flex items-center gap-1 rounded-xl border px-1.5 py-0.5"
              >
                <span className="text-muted-foreground text-xs">Vị trí</span>
                <Input
                  type="number"
                  min={1}
                  max={total}
                  value={positionInputValue}
                  onChange={(event) =>
                    setEditingPosition({ baseIndex: index, value: event.target.value })
                  }
                  onBlur={() => setEditingPosition(null)}
                  disabled={isReordering}
                  aria-label={`Vị trí của câu ${questionNumber} (từ 1 đến ${total})`}
                  className="bg-background h-6 w-12 rounded-lg px-1.5 text-center text-xs tabular-nums md:text-xs"
                />
                {isPositionDraftChanged ? (
                  <Button
                    type="submit"
                    size="icon-xs"
                    variant="secondary"
                    disabled={isReordering}
                    onMouseDown={(event) => event.preventDefault()}
                    aria-label={`Chuyển câu ${questionNumber} sang vị trí mới`}
                  >
                    <CornerDownLeftIcon aria-hidden="true" />
                  </Button>
                ) : null}
              </form>
            ) : null}

            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              disabled={isReordering || index === 0}
              onClick={() => onMoveToIndex(index, index - 1)}
              aria-label={`Di chuyển câu ${questionNumber} lên trên`}
            >
              <ArrowUpIcon aria-hidden="true" />
            </Button>

            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              disabled={isReordering || index === total - 1}
              onClick={() => onMoveToIndex(index, index + 1)}
              aria-label={`Di chuyển câu ${questionNumber} xuống dưới`}
            >
              <ArrowDownIcon aria-hidden="true" />
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onEdit(question)}
              disabled={isReordering}
            >
              <PencilIcon data-icon="inline-start" aria-hidden="true" />
              Sửa
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => onDelete(question, questionNumber)}
              disabled={isReordering}
              aria-label={`Xóa câu ${questionNumber}`}
              className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2Icon aria-hidden="true" />
            </Button>
          </div>
        </div>

        <MarkdownContent content={question.content} compact className="pt-0.5" />
        {question.imageUrl ? (
          <ZoomableImage
            src={question.imageUrl}
            alt={`Hình ảnh minh họa câu ${questionNumber}`}
            size="thumbnail"
            className="mt-1"
          />
        ) : null}
      </CardHeader>

      <CardContent className="flex flex-col gap-3 pt-0">
        {isFillBlank ? (
          <div className="border-success/30 bg-success/10 flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 text-xs">
            <CheckCircle2Icon className="text-success size-4 shrink-0" aria-hidden="true" />
            <span className="text-success shrink-0 font-semibold">Đáp án chấp nhận:</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {question.options.map((opt, optIdx) => (
                <Badge
                  key={opt.id}
                  variant={optIdx === 0 ? 'default' : 'outline'}
                  className={cn(
                    'font-mono text-xs',
                    optIdx === 0 && 'bg-success text-success-foreground border-transparent',
                  )}
                >
                  {opt.text}
                </Badge>
              ))}
            </div>
          </div>
        ) : correctEntries.length === 1 ? (
          <div className="border-success/30 bg-success/10 flex items-start gap-2 rounded-xl border px-3 py-2 text-xs">
            <CheckCircle2Icon className="text-success mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-1.5">
              <span className="text-success shrink-0 font-semibold">
                Đáp án đúng ({correctEntries[0]!.letter}):
              </span>
              <div className="min-w-0 flex-1">
                <MarkdownContent
                  content={correctEntries[0]!.opt.text}
                  compact
                  className="text-xs"
                />
              </div>
            </div>
          </div>
        ) : correctEntries.length > 1 ? (
          <div className="border-success/30 bg-success/10 flex items-start gap-2 rounded-xl border px-3 py-2 text-xs">
            <CheckCircle2Icon className="text-success mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
              <span className="text-success shrink-0 font-semibold">
                {correctEntries.length} đáp án đúng (
                {correctEntries.map((entry) => entry.letter).join(', ')})
              </span>
            </div>
          </div>
        ) : null}

        {!isFillBlank ? (
          <Collapsible open={optionsExpanded} onOpenChange={setOptionsExpanded}>
            <CollapsibleTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="text-muted-foreground hover:text-foreground px-2"
                />
              }
            >
              <span>
                {optionsExpanded
                  ? 'Thu gọn danh sách phương án'
                  : `Xem tất cả phương án (${question.options.length})`}
              </span>
              <ChevronDownIcon
                className={cn('transition-transform duration-150', optionsExpanded && 'rotate-180')}
                aria-hidden="true"
              />
            </CollapsibleTrigger>

            <CollapsibleContent className="flex flex-col gap-2 pt-2">
              {question.options.map((opt, optIdx) => (
                <div
                  key={opt.id}
                  className={cn(
                    'flex flex-col gap-1.5 rounded-xl border px-3 py-2 text-xs',
                    opt.isCorrect ? 'border-success/40 bg-success/5' : 'border-border bg-muted/25',
                  )}
                >
                  <div className="flex items-start gap-2">
                    <span
                      className={cn(
                        'flex size-5 shrink-0 items-center justify-center rounded-md border font-mono text-[11px] font-semibold',
                        opt.isCorrect
                          ? 'border-success/40 bg-success text-success-foreground'
                          : 'border-border bg-background text-muted-foreground',
                      )}
                    >
                      {getOptionLetter(optIdx)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <MarkdownContent content={opt.text} compact className="text-xs" />
                    </div>
                  </div>
                  {opt.explanation ? (
                    <div className="border-border/70 text-muted-foreground border-t pt-1.5 pl-7">
                      <MarkdownContent content={opt.explanation} compact className="text-xs" />
                    </div>
                  ) : null}
                </div>
              ))}
              {question.explanationImageUrl ? (
                <ZoomableImage
                  src={question.explanationImageUrl}
                  alt={`Hình ảnh minh họa giải thích câu ${questionNumber}`}
                  caption="Hình ảnh minh họa giải thích"
                  size="thumbnail"
                />
              ) : null}
            </CollapsibleContent>
          </Collapsible>
        ) : question.explanationImageUrl ? (
          <ZoomableImage
            src={question.explanationImageUrl}
            alt={`Hình ảnh minh họa giải thích câu ${questionNumber}`}
            caption="Hình ảnh minh họa giải thích"
            size="thumbnail"
          />
        ) : null}
      </CardContent>
    </Card>
  )
}
