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
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Card, CardAction, CardContent, CardHeader } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from '@/components/ui/input-group'
import { Item, ItemContent, ItemGroup, ItemMedia } from '@/components/ui/item'
import { Separator } from '@/components/ui/separator'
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
      <CardHeader className="gap-2 pb-3">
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

        <CardAction className="flex flex-wrap items-center justify-end gap-1.5">
          {total > 1 ? (
            <form onSubmit={handlePositionFormSubmit} noValidate>
              <InputGroup className="h-7 w-auto">
                <InputGroupAddon align="inline-start">
                  <InputGroupText className="text-xs">Vị trí</InputGroupText>
                </InputGroupAddon>
                <InputGroupInput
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
                  className="h-7 w-12 px-1.5 text-center text-xs tabular-nums md:text-xs"
                />
                {isPositionDraftChanged ? (
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      type="submit"
                      size="icon-xs"
                      variant="secondary"
                      disabled={isReordering}
                      onMouseDown={(event) => event.preventDefault()}
                      aria-label={`Chuyển câu ${questionNumber} sang vị trí mới`}
                    >
                      <CornerDownLeftIcon aria-hidden="true" />
                    </InputGroupButton>
                  </InputGroupAddon>
                ) : null}
              </InputGroup>
            </form>
          ) : null}

          <ButtonGroup>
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
          </ButtonGroup>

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
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-3 pt-0">
        <MarkdownContent content={question.content} compact />
        {question.imageUrl ? (
          <ZoomableImage
            src={question.imageUrl}
            alt={`Hình ảnh minh họa câu ${questionNumber}`}
            size="thumbnail"
          />
        ) : null}

        {isFillBlank ? (
          <Alert variant="success" className="py-2.5">
            <CheckCircle2Icon aria-hidden="true" />
            <AlertTitle className="text-xs font-semibold">Đáp án chấp nhận</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center gap-1.5 pt-1">
              {question.options.map((opt, optIdx) => (
                <Badge
                  key={opt.id}
                  variant={optIdx === 0 ? 'success' : 'outline'}
                  className="font-mono"
                >
                  {opt.text}
                </Badge>
              ))}
            </AlertDescription>
          </Alert>
        ) : correctEntries.length === 1 ? (
          <Alert variant="success" className="py-2.5">
            <CheckCircle2Icon aria-hidden="true" />
            <AlertTitle className="text-xs font-semibold">
              Đáp án đúng ({correctEntries[0]!.letter})
            </AlertTitle>
            <AlertDescription className="text-foreground pt-0.5">
              <MarkdownContent
                content={correctEntries[0]!.opt.text}
                compact
                className="text-xs"
              />
            </AlertDescription>
          </Alert>
        ) : correctEntries.length > 1 ? (
          <Alert variant="success" className="py-2.5">
            <CheckCircle2Icon aria-hidden="true" />
            <AlertTitle className="text-xs font-semibold">
              {correctEntries.length} đáp án đúng (
              {correctEntries.map((entry) => entry.letter).join(', ')})
            </AlertTitle>
          </Alert>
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
                data-icon="inline-end"
                className={cn('transition-transform duration-150', optionsExpanded && 'rotate-180')}
                aria-hidden="true"
              />
            </CollapsibleTrigger>

            <CollapsibleContent className="flex flex-col gap-2 pt-2">
              <ItemGroup className="gap-2">
                {question.options.map((opt, optIdx) => (
                  <Item
                    key={opt.id}
                    variant={opt.isCorrect ? 'outline' : 'muted'}
                    size="xs"
                    className={cn(
                      'flex-col items-stretch rounded-xl',
                      opt.isCorrect && 'border-success/40 bg-success/5',
                    )}
                  >
                    <div className="flex items-start gap-2">
                      <ItemMedia>
                        <Badge
                          variant={opt.isCorrect ? 'success' : 'outline'}
                          className="size-5 justify-center rounded-md px-0 font-mono text-[11px]"
                        >
                          {getOptionLetter(optIdx)}
                        </Badge>
                      </ItemMedia>
                      <ItemContent className="min-w-0">
                        <MarkdownContent content={opt.text} compact className="text-xs" />
                      </ItemContent>
                    </div>
                    {opt.explanation ? (
                      <>
                        <Separator />
                        <div className="text-muted-foreground pl-7">
                          <MarkdownContent content={opt.explanation} compact className="text-xs" />
                        </div>
                      </>
                    ) : null}
                  </Item>
                ))}
              </ItemGroup>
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
