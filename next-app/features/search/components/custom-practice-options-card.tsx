'use client'

import * as React from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { CUSTOM_PRACTICE_LIMIT_PRESETS, MAX_CUSTOM_PRACTICE_QUESTIONS } from '../schemas'
import type { LimitChoice } from '../custom-practice'

export interface CustomPracticeOptionsCardProps {
  limitChoice: LimitChoice
  customLimitText: string
  customLimitInvalid: boolean
  shuffleQuestions: boolean
  onLimitChoiceChange: (choice: LimitChoice) => void
  onCustomLimitTextChange: (text: string) => void
  onShuffleQuestionsChange: (next: boolean) => void
}

export function CustomPracticeOptionsCard({
  limitChoice,
  customLimitText,
  customLimitInvalid,
  shuffleQuestions,
  onLimitChoiceChange,
  onCustomLimitTextChange,
  onShuffleQuestionsChange,
}: CustomPracticeOptionsCardProps) {
  const customInputId = React.useId()
  const shuffleId = React.useId()
  const limitLabelId = React.useId()

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Thiết lập phiên làm bài</CardTitle>
        <CardDescription>
          Câu hỏi được rút ngẫu nhiên, không trùng lặp từ mọi bộ đề khớp bộ lọc.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          <Field>
            <FieldTitle id={limitLabelId}>Số câu muốn luyện</FieldTitle>
            <ToggleGroup
              value={[limitChoice]}
              onValueChange={(values) => {
                const next = values[0] as LimitChoice | undefined
                if (next) onLimitChoiceChange(next)
              }}
              variant="outline"
              size="sm"
              className="flex-wrap"
              aria-labelledby={limitLabelId}
            >
              {CUSTOM_PRACTICE_LIMIT_PRESETS.map((preset) => (
                <ToggleGroupItem key={preset} value={String(preset)}>
                  {preset}
                </ToggleGroupItem>
              ))}
              <ToggleGroupItem value="all">Tất cả</ToggleGroupItem>
              <ToggleGroupItem value="custom">Tùy chỉnh</ToggleGroupItem>
            </ToggleGroup>
            <FieldDescription>
              Mỗi phiên tối đa {MAX_CUSTOM_PRACTICE_QUESTIONS} câu để lưu được lịch sử.
            </FieldDescription>
          </Field>

          {limitChoice === 'custom' ? (
            <Field data-invalid={customLimitInvalid}>
              <FieldLabel htmlFor={customInputId}>Nhập số câu</FieldLabel>
              <Input
                id={customInputId}
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_CUSTOM_PRACTICE_QUESTIONS}
                value={customLimitText}
                onChange={(event) => onCustomLimitTextChange(event.target.value)}
                aria-invalid={customLimitInvalid}
                placeholder="Ví dụ: 15"
              />
              {customLimitInvalid ? (
                <FieldError>
                  Hãy nhập số nguyên từ 1 đến {MAX_CUSTOM_PRACTICE_QUESTIONS}.
                </FieldError>
              ) : null}
            </Field>
          ) : null}

          <Field
            orientation="horizontal"
            className="border-border bg-muted/20 items-center justify-between gap-4 rounded-2xl border p-4"
          >
            <FieldContent>
              <FieldLabel htmlFor={shuffleId}>Đảo thứ tự câu hỏi</FieldLabel>
              <FieldDescription>
                Tắt để giữ thứ tự theo bộ đề; phương án câu 1 đáp án &amp; nhiều đáp án luôn tự đảo
                ngẫu nhiên (câu Đúng / Sai giữ cố định).
              </FieldDescription>
            </FieldContent>
            <Switch
              id={shuffleId}
              checked={shuffleQuestions}
              onCheckedChange={onShuffleQuestionsChange}
            />
          </Field>
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
