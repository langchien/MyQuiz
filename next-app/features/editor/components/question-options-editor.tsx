'use client'

import * as React from 'react'
import { AlertTriangleIcon, ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Item, ItemActions, ItemContent, ItemGroup, ItemHeader } from '@/components/ui/item'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import type { QuestionOptionDraft, QuestionOptionValidationError } from '../reorder'
import {
  MAX_OPTIONS_PER_QUESTION,
  MIN_MULTIPLE_CHOICE_CORRECT,
  MIN_OPTIONS_PER_QUESTION,
  OPTION_EXPLANATION_MAX_LENGTH,
  OPTION_TEXT_MAX_LENGTH,
  type SupportedQuestionType,
} from '../schemas'

export interface QuestionOptionsEditorProps {
  questionType: Exclude<SupportedQuestionType, 'FILL_BLANK'>
  options: QuestionOptionDraft[]
  disabled?: boolean
  optionsError?: string
  optionErrors: Record<string, QuestionOptionValidationError>
  deletedCorrectWarning: boolean
  onSelectCorrect: (clientKey: string) => void
  onToggleCorrect: (clientKey: string, checked: boolean) => void
  onChangeOptionText: (clientKey: string, text: string) => void
  onChangeOptionExplanation: (clientKey: string, explanation: string) => void
  onMoveOption: (fromIndex: number, toIndex: number) => void
  onRemoveOption: (clientKey: string) => void
  onAddOption: () => void
}

function getOptionLetter(index: number): string {
  return String.fromCharCode(65 + index)
}

export function QuestionOptionsEditor({
  questionType,
  options,
  disabled = false,
  optionsError,
  optionErrors,
  deletedCorrectWarning,
  onSelectCorrect,
  onToggleCorrect,
  onChangeOptionText,
  onChangeOptionExplanation,
  onMoveOption,
  onRemoveOption,
  onAddOption,
}: QuestionOptionsEditorProps) {
  const baseId = React.useId()
  const isMultiple = questionType === 'MULTIPLE_CHOICE'
  const isTrueFalse = questionType === 'TRUE_FALSE'
  const correctOptionKey = options.find((opt) => opt.isCorrect)?.clientKey ?? ''
  const correctCount = options.filter((opt) => opt.isCorrect).length
  const canAdd = !isTrueFalse && options.length < MAX_OPTIONS_PER_QUESTION
  const canRemove = !isTrueFalse && options.length > MIN_OPTIONS_PER_QUESTION

  const renderOptionCard = (option: QuestionOptionDraft, index: number) => {
    const letter = getOptionLetter(index)
    const rowErrors = optionErrors[option.clientKey]
    const controlId = `${baseId}-correct-${option.clientKey}`
    const textId = `${baseId}-text-${option.clientKey}`
    const expId = `${baseId}-exp-${option.clientKey}`

    return (
      <Item
        key={option.clientKey}
        variant="outline"
        size="sm"
        className={cn(
          'flex-col items-stretch gap-3',
          option.isCorrect ? 'border-success/50 bg-success/5' : 'bg-card/60',
        )}
      >
        <ItemHeader className="flex-wrap">
          <div className="flex items-center gap-2.5">
            {isMultiple ? (
              <Checkbox
                id={controlId}
                checked={option.isCorrect}
                disabled={disabled}
                onCheckedChange={(checked) => onToggleCorrect(option.clientKey, Boolean(checked))}
                aria-label={`Đánh dấu phương án ${letter} là đáp án đúng`}
              />
            ) : (
              <RadioGroupItem
                id={controlId}
                value={option.clientKey}
                disabled={disabled}
                aria-label={`Chọn phương án ${letter} là đáp án đúng`}
              />
            )}

            <FieldLabel htmlFor={controlId} className="cursor-pointer items-center gap-2">
              <Badge
                variant={option.isCorrect ? 'success' : 'outline'}
                className="size-6 justify-center rounded-lg px-0 font-mono"
              >
                {letter}
              </Badge>
              <span
                className={cn(
                  'text-xs font-medium',
                  option.isCorrect ? 'text-success' : 'text-muted-foreground',
                )}
              >
                {option.isCorrect ? 'Đáp án đúng' : 'Đánh dấu đáp án đúng'}
              </span>
            </FieldLabel>
          </div>

          {!isTrueFalse ? (
            <ItemActions>
              <ButtonGroup>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-xs"
                  disabled={disabled || index === 0}
                  onClick={() => onMoveOption(index, index - 1)}
                  aria-label={`Di chuyển phương án ${letter} lên trên`}
                >
                  <ArrowUpIcon aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-xs"
                  disabled={disabled || index === options.length - 1}
                  onClick={() => onMoveOption(index, index + 1)}
                  aria-label={`Di chuyển phương án ${letter} xuống dưới`}
                >
                  <ArrowDownIcon aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-xs"
                  disabled={disabled || !canRemove}
                  onClick={() => onRemoveOption(option.clientKey)}
                  aria-label={`Xóa phương án ${letter}`}
                  className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2Icon aria-hidden="true" />
                </Button>
              </ButtonGroup>
            </ItemActions>
          ) : null}
        </ItemHeader>

        <ItemContent className="gap-2.5">
          <Field data-invalid={Boolean(rowErrors?.text)} data-disabled={disabled}>
            <FieldLabel htmlFor={textId} className="sr-only">
              Nội dung phương án {letter}
            </FieldLabel>
            <Textarea
              id={textId}
              value={option.text}
              onChange={(event) => onChangeOptionText(option.clientKey, event.target.value)}
              placeholder={`Nhập nội dung phương án ${letter}...`}
              maxLength={OPTION_TEXT_MAX_LENGTH}
              disabled={disabled}
              aria-invalid={Boolean(rowErrors?.text)}
              className={isTrueFalse ? 'min-h-10' : 'min-h-12'}
            />
            {rowErrors?.text ? <FieldError>{rowErrors.text}</FieldError> : null}
          </Field>

          <Field data-invalid={Boolean(rowErrors?.explanation)} data-disabled={disabled}>
            <FieldLabel htmlFor={expId} className="sr-only">
              Giải thích riêng cho phương án {letter}
            </FieldLabel>
            <Textarea
              id={expId}
              value={option.explanation}
              onChange={(event) => onChangeOptionExplanation(option.clientKey, event.target.value)}
              placeholder={`Giải thích riêng cho phương án ${letter} (tùy chọn)...`}
              maxLength={OPTION_EXPLANATION_MAX_LENGTH}
              disabled={disabled}
              aria-invalid={Boolean(rowErrors?.explanation)}
              className="min-h-10 text-xs md:text-xs"
            />
            {rowErrors?.explanation ? <FieldError>{rowErrors.explanation}</FieldError> : null}
          </Field>
        </ItemContent>
      </Item>
    )
  }

  return (
    <FieldSet className="gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <FieldLegend variant="label" className="mb-0">
            {isTrueFalse ? 'Phương án Đúng / Sai (thứ tự cố định)' : 'Phương án trả lời'}
          </FieldLegend>
          {!isTrueFalse ? (
            <Badge variant="outline" className="tabular-nums">
              {options.length}/{MAX_OPTIONS_PER_QUESTION}
            </Badge>
          ) : null}
          {isMultiple ? (
            <Badge
              variant={correctCount >= MIN_MULTIPLE_CHOICE_CORRECT ? 'success' : 'outline'}
              className="tabular-nums"
            >
              {correctCount} đáp án đúng (cần ≥ {MIN_MULTIPLE_CHOICE_CORRECT})
            </Badge>
          ) : null}
        </div>

        {!isTrueFalse ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || !canAdd}
            onClick={onAddOption}
          >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Thêm phương án
          </Button>
        ) : null}
      </div>

      {deletedCorrectWarning ? (
        <Alert variant="warning">
          <AlertTriangleIcon />
          <AlertTitle>Cần kiểm tra lại đáp án đúng</AlertTitle>
          <AlertDescription className="text-foreground">
            Bạn vừa xóa một phương án từng được đánh dấu là đáp án đúng. Hãy đảm bảo đã chọn đủ đáp
            án đúng trước khi lưu.
          </AlertDescription>
        </Alert>
      ) : null}

      {optionsError ? <FieldError>{optionsError}</FieldError> : null}

      {isMultiple ? (
        <ItemGroup className="gap-3">
          {options.map((option, index) => renderOptionCard(option, index))}
        </ItemGroup>
      ) : (
        <RadioGroup
          value={correctOptionKey}
          disabled={disabled}
          onValueChange={(value) => {
            if (typeof value === 'string' && value.length > 0) {
              onSelectCorrect(value)
            }
          }}
          className="gap-3"
        >
          {options.map((option, index) => renderOptionCard(option, index))}
        </RadioGroup>
      )}
    </FieldSet>
  )
}
