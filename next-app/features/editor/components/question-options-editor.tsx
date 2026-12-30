'use client'

import * as React from 'react'
import { AlertTriangleIcon, ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import type { QuestionOptionDraft, QuestionOptionValidationError } from '../reorder'
import {
  MAX_OPTIONS_PER_QUESTION,
  MIN_OPTIONS_PER_QUESTION,
  OPTION_EXPLANATION_MAX_LENGTH,
  OPTION_TEXT_MAX_LENGTH,
} from '../schemas'

export interface QuestionOptionsEditorProps {
  options: QuestionOptionDraft[]
  disabled?: boolean
  optionsError?: string
  optionErrors: Record<string, QuestionOptionValidationError>
  deletedCorrectWarning: boolean
  onSelectCorrect: (clientKey: string) => void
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
  options,
  disabled = false,
  optionsError,
  optionErrors,
  deletedCorrectWarning,
  onSelectCorrect,
  onChangeOptionText,
  onChangeOptionExplanation,
  onMoveOption,
  onRemoveOption,
  onAddOption,
}: QuestionOptionsEditorProps) {
  const baseId = React.useId()
  const correctOptionKey = options.find((opt) => opt.isCorrect)?.clientKey ?? ''
  const canAdd = options.length < MAX_OPTIONS_PER_QUESTION
  const canRemove = options.length > MIN_OPTIONS_PER_QUESTION

  return (
    <FieldSet className="gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FieldLegend variant="label" className="mb-0">
            Phương án trả lời
          </FieldLegend>
          <Badge variant="outline" className="tabular-nums">
            {options.length}/{MAX_OPTIONS_PER_QUESTION}
          </Badge>
        </div>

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
      </div>

      {deletedCorrectWarning ? (
        <Alert className="border-warning/40 bg-warning/10">
          <AlertTriangleIcon className="text-warning" />
          <AlertTitle>Cần chọn lại đáp án đúng</AlertTitle>
          <AlertDescription className="text-foreground">
            Bạn vừa xóa phương án từng được đánh dấu là đáp án đúng. Hãy chọn 1 đáp án đúng mới
            trước khi lưu.
          </AlertDescription>
        </Alert>
      ) : null}

      {optionsError ? <FieldError>{optionsError}</FieldError> : null}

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
        {options.map((option, index) => {
          const letter = getOptionLetter(index)
          const rowErrors = optionErrors[option.clientKey]
          const radioId = `${baseId}-correct-${option.clientKey}`
          const textId = `${baseId}-text-${option.clientKey}`
          const expId = `${baseId}-exp-${option.clientKey}`

          return (
            <div
              key={option.clientKey}
              className={cn(
                'flex flex-col gap-3 rounded-2xl border p-3.5 transition-colors',
                option.isCorrect ? 'border-success/50 bg-success/5' : 'border-border bg-card/60',
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <RadioGroupItem
                    id={radioId}
                    value={option.clientKey}
                    disabled={disabled}
                    aria-label={`Chọn phương án ${letter} là đáp án đúng`}
                  />
                  <FieldLabel htmlFor={radioId} className="cursor-pointer items-center gap-2">
                    <span
                      className={cn(
                        'flex size-6 items-center justify-center rounded-lg border font-mono text-xs font-semibold',
                        option.isCorrect
                          ? 'border-success/40 bg-success text-success-foreground'
                          : 'border-border bg-muted text-muted-foreground',
                      )}
                    >
                      {letter}
                    </span>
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

                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    disabled={disabled || index === 0}
                    onClick={() => onMoveOption(index, index - 1)}
                    aria-label={`Di chuyển phương án ${letter} lên trên`}
                  >
                    <ArrowUpIcon aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    disabled={disabled || index === options.length - 1}
                    onClick={() => onMoveOption(index, index + 1)}
                    aria-label={`Di chuyển phương án ${letter} xuống dưới`}
                  >
                    <ArrowDownIcon aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    disabled={disabled || !canRemove}
                    onClick={() => onRemoveOption(option.clientKey)}
                    aria-label={`Xóa phương án ${letter}`}
                    className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2Icon aria-hidden="true" />
                  </Button>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <Field data-invalid={Boolean(rowErrors?.text)}>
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
                    className="min-h-12"
                  />
                  {rowErrors?.text ? <FieldError>{rowErrors.text}</FieldError> : null}
                </Field>

                <Field data-invalid={Boolean(rowErrors?.explanation)}>
                  <FieldLabel htmlFor={expId} className="sr-only">
                    Giải thích riêng cho phương án {letter}
                  </FieldLabel>
                  <Textarea
                    id={expId}
                    value={option.explanation}
                    onChange={(event) =>
                      onChangeOptionExplanation(option.clientKey, event.target.value)
                    }
                    placeholder={`Giải thích riêng cho phương án ${letter} (tùy chọn)...`}
                    maxLength={OPTION_EXPLANATION_MAX_LENGTH}
                    disabled={disabled}
                    aria-invalid={Boolean(rowErrors?.explanation)}
                    className="min-h-10 text-xs md:text-xs"
                  />
                  {rowErrors?.explanation ? <FieldError>{rowErrors.explanation}</FieldError> : null}
                </Field>
              </div>
            </div>
          )
        })}
      </RadioGroup>
    </FieldSet>
  )
}
