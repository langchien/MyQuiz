'use client'

import * as React from 'react'
import { ArrowDownIcon, ArrowUpIcon, CaseSensitiveIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Item, ItemActions, ItemContent, ItemGroup, ItemHeader } from '@/components/ui/item'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import type { QuestionOptionDraft, QuestionOptionValidationError } from '../reorder'
import {
  FILL_BLANK_ANSWER_MAX_LENGTH,
  MAX_FILL_BLANK_ANSWERS,
  MIN_FILL_BLANK_ANSWERS,
} from '../schemas'

export interface QuestionFillBlankEditorProps {
  answers: QuestionOptionDraft[]
  caseSensitive: boolean
  disabled?: boolean
  optionsError?: string
  optionErrors: Record<string, QuestionOptionValidationError>
  onChangeCaseSensitive: (next: boolean) => void
  onChangeAnswerText: (clientKey: string, text: string) => void
  onMoveAnswer: (fromIndex: number, toIndex: number) => void
  onRemoveAnswer: (clientKey: string) => void
  onAddAnswer: () => void
}

export function QuestionFillBlankEditor({
  answers,
  caseSensitive,
  disabled = false,
  optionsError,
  optionErrors,
  onChangeCaseSensitive,
  onChangeAnswerText,
  onMoveAnswer,
  onRemoveAnswer,
  onAddAnswer,
}: QuestionFillBlankEditorProps) {
  const baseId = React.useId()
  const caseSwitchId = `${baseId}-case-sensitive`
  const canAdd = answers.length < MAX_FILL_BLANK_ANSWERS
  const canRemove = answers.length > MIN_FILL_BLANK_ANSWERS

  return (
    <FieldSet className="gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FieldLegend variant="label" className="mb-0">
            Đáp án được chấp nhận
          </FieldLegend>
          <Badge variant="outline" className="tabular-nums">
            {answers.length}/{MAX_FILL_BLANK_ANSWERS}
          </Badge>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || !canAdd}
          onClick={onAddAnswer}
        >
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          Thêm biến thể đáp án
        </Button>
      </div>

      <FieldDescription>
        Dòng đầu tiên là <strong>đáp án chính</strong> hiển thị khi giải thích; các dòng tiếp theo
        là những cách viết hợp lệ khác (ví dụ: Kanji &amp; Hiragana, tên đầy đủ &amp; viết tắt).
      </FieldDescription>

      {optionsError ? <FieldError>{optionsError}</FieldError> : null}

      <ItemGroup className="gap-2.5">
        {answers.map((answer, index) => {
          const isPrimary = index === 0
          const rowError = optionErrors[answer.clientKey]
          const inputId = `${baseId}-ans-${answer.clientKey}`

          return (
            <Item
              key={answer.clientKey}
              variant="outline"
              size="sm"
              className={cn(
                'flex-col items-stretch gap-2',
                isPrimary ? 'border-success/50 bg-success/5' : 'bg-card/60',
              )}
            >
              <ItemHeader>
                <Badge variant={isPrimary ? 'success' : 'outline'}>
                  {isPrimary ? 'Đáp án chính' : `Biến thể #${index + 1}`}
                </Badge>

                <ItemActions>
                  <ButtonGroup>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-xs"
                      disabled={disabled || index === 0}
                      onClick={() => onMoveAnswer(index, index - 1)}
                      aria-label={`Di chuyển đáp án ${index + 1} lên trên`}
                    >
                      <ArrowUpIcon aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-xs"
                      disabled={disabled || index === answers.length - 1}
                      onClick={() => onMoveAnswer(index, index + 1)}
                      aria-label={`Di chuyển đáp án ${index + 1} xuống dưới`}
                    >
                      <ArrowDownIcon aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-xs"
                      disabled={disabled || !canRemove}
                      onClick={() => onRemoveAnswer(answer.clientKey)}
                      aria-label={`Xóa đáp án ${index + 1}`}
                      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2Icon aria-hidden="true" />
                    </Button>
                  </ButtonGroup>
                </ItemActions>
              </ItemHeader>

              <ItemContent>
                <Field data-invalid={Boolean(rowError?.text)} data-disabled={disabled}>
                  <FieldLabel htmlFor={inputId} className="sr-only">
                    {isPrimary ? 'Đáp án chính' : `Biến thể đáp án ${index + 1}`}
                  </FieldLabel>
                  <Input
                    id={inputId}
                    type="text"
                    value={answer.text}
                    onChange={(event) => onChangeAnswerText(answer.clientKey, event.target.value)}
                    placeholder={
                      isPrimary
                        ? 'Nhập đáp án chính xác (VD: EXPLAIN ANALYZE hoặc としょかん)...'
                        : 'Nhập cách viết thay thế cũng được chấp nhận...'
                    }
                    maxLength={FILL_BLANK_ANSWER_MAX_LENGTH}
                    disabled={disabled}
                    aria-invalid={Boolean(rowError?.text)}
                    className="font-mono text-sm"
                  />
                  {rowError?.text ? <FieldError>{rowError.text}</FieldError> : null}
                </Field>
              </ItemContent>
            </Item>
          )
        })}
      </ItemGroup>

      <Field
        orientation="horizontal"
        data-disabled={disabled}
        className="border-border bg-muted/20 items-center justify-between gap-4 rounded-2xl border p-3.5"
      >
        <FieldContent>
          <FieldLabel htmlFor={caseSwitchId} className="items-center gap-1.5">
            <CaseSensitiveIcon className="text-muted-foreground size-4" aria-hidden="true" />
            Phân biệt chữ HOA / thường
          </FieldLabel>
          <FieldDescription>
            Mặc định tắt (bỏ qua HOA/thường). Chỉ bật khi cú pháp/tên lệnh bắt buộc đúng chữ hoa
            thường. Khoảng trắng thừa luôn được tự động chuẩn hóa.
          </FieldDescription>
        </FieldContent>
        <Switch
          id={caseSwitchId}
          checked={caseSensitive}
          disabled={disabled}
          onCheckedChange={onChangeCaseSensitive}
        />
      </Field>
    </FieldSet>
  )
}
