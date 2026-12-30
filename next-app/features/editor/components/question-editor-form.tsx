'use client'

import * as React from 'react'
import { AlertCircleIcon, EyeIcon, ImageIcon, PencilIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import {
  createEmptyOptionDraft,
  moveItemToIndex,
  type QuestionDraft,
  type QuestionDraftValidationErrors,
} from '../reorder'
import {
  MAX_OPTIONS_PER_QUESTION,
  QUESTION_CONTENT_MAX_LENGTH,
  QUESTION_EXPLANATION_MAX_LENGTH,
  QUESTION_HINT_MAX_LENGTH,
} from '../schemas'
import { QuestionMarkdownPreview } from './question-markdown-preview'
import { QuestionOptionsEditor } from './question-options-editor'

export interface QuestionEditorFormProps {
  formId: string
  draft: QuestionDraft
  activeTab: 'edit' | 'preview'
  onActiveTabChange: (tab: 'edit' | 'preview') => void
  errors: QuestionDraftValidationErrors
  deletedCorrectWarning: boolean
  imageUrl?: string | null
  explanationImageUrl?: string | null
  disabled?: boolean
  submitError?: string | null
  onChangeDraft: (updater: (prev: QuestionDraft) => QuestionDraft) => void
  onSelectCorrectOption: (clientKey: string) => void
  onRemoveOption: (clientKey: string) => void
  onSubmit: () => void
}

export function QuestionEditorForm({
  formId,
  draft,
  activeTab,
  onActiveTabChange,
  errors,
  deletedCorrectWarning,
  imageUrl = null,
  explanationImageUrl = null,
  disabled = false,
  submitError = null,
  onChangeDraft,
  onSelectCorrectOption,
  onRemoveOption,
  onSubmit,
}: QuestionEditorFormProps) {
  const contentId = React.useId()
  const hintId = React.useId()
  const explanationId = React.useId()

  const hasPreservedImages = Boolean(imageUrl || explanationImageUrl)

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSubmit()
  }

  return (
    <form id={formId} onSubmit={handleSubmit} className="flex flex-col gap-5">
      {submitError ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Không thể lưu câu hỏi</AlertTitle>
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      ) : null}

      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          if (value === 'edit' || value === 'preview') {
            onActiveTabChange(value)
          }
        }}
        className="gap-4"
      >
        <TabsList className="w-full sm:w-fit">
          <TabsTrigger value="edit" className="px-3">
            <PencilIcon aria-hidden="true" />
            Chỉnh sửa
          </TabsTrigger>
          <TabsTrigger value="preview" className="px-3">
            <EyeIcon aria-hidden="true" />
            Xem trước
          </TabsTrigger>
        </TabsList>

        <TabsContent value="edit" className="flex flex-col gap-6">
          <FieldGroup>
            <Field data-invalid={Boolean(errors.content)}>
              <FieldLabel htmlFor={contentId}>Nội dung câu hỏi</FieldLabel>
              <Textarea
                id={contentId}
                value={draft.content}
                onChange={(event) =>
                  onChangeDraft((prev) => ({ ...prev, content: event.target.value }))
                }
                placeholder="Nhập nội dung câu hỏi (hỗ trợ Markdown, khối code, tiếng Nhật)..."
                maxLength={QUESTION_CONTENT_MAX_LENGTH}
                disabled={disabled}
                aria-invalid={Boolean(errors.content)}
                className="min-h-24"
              />
              <FieldDescription>
                Hỗ trợ Markdown: **in đậm**, `inline code`, khối code và bảng.
              </FieldDescription>
              {errors.content ? <FieldError>{errors.content}</FieldError> : null}
            </Field>

            {hasPreservedImages ? (
              <Alert className="border-border bg-muted/30">
                <ImageIcon className="text-muted-foreground" />
                <AlertTitle>Ảnh minh họa gốc được giữ nguyên</AlertTitle>
                <AlertDescription>
                  Câu hỏi này có đính kèm URL hình ảnh từ trước. Lưu chỉnh sửa sẽ bảo toàn nguyên
                  vẹn hình ảnh; bạn có thể xem lại ở tab Xem trước.
                </AlertDescription>
              </Alert>
            ) : null}

            <QuestionOptionsEditor
              options={draft.options}
              disabled={disabled}
              optionsError={errors.options}
              optionErrors={errors.optionErrors}
              deletedCorrectWarning={deletedCorrectWarning}
              onSelectCorrect={onSelectCorrectOption}
              onChangeOptionText={(clientKey, text) =>
                onChangeDraft((prev) => ({
                  ...prev,
                  options: prev.options.map((opt) =>
                    opt.clientKey === clientKey ? { ...opt, text } : opt,
                  ),
                }))
              }
              onChangeOptionExplanation={(clientKey, explanation) =>
                onChangeDraft((prev) => ({
                  ...prev,
                  options: prev.options.map((opt) =>
                    opt.clientKey === clientKey ? { ...opt, explanation } : opt,
                  ),
                }))
              }
              onMoveOption={(fromIndex, toIndex) =>
                onChangeDraft((prev) => ({
                  ...prev,
                  options: moveItemToIndex(prev.options, fromIndex, toIndex),
                }))
              }
              onRemoveOption={onRemoveOption}
              onAddOption={() =>
                onChangeDraft((prev) => {
                  if (prev.options.length >= MAX_OPTIONS_PER_QUESTION) {
                    return prev
                  }
                  return {
                    ...prev,
                    options: [...prev.options, createEmptyOptionDraft()],
                  }
                })
              }
            />

            <Separator />

            <Field data-invalid={Boolean(errors.hint)}>
              <FieldLabel htmlFor={hintId}>Gợi ý (tùy chọn)</FieldLabel>
              <Textarea
                id={hintId}
                value={draft.hint}
                onChange={(event) =>
                  onChangeDraft((prev) => ({ ...prev, hint: event.target.value }))
                }
                placeholder="Gợi ý ngắn giúp người học tự suy luận trước khi chọn đáp án..."
                maxLength={QUESTION_HINT_MAX_LENGTH}
                disabled={disabled}
                aria-invalid={Boolean(errors.hint)}
                className="min-h-16"
              />
              {errors.hint ? <FieldError>{errors.hint}</FieldError> : null}
            </Field>

            <Field data-invalid={Boolean(errors.explanation)}>
              <FieldLabel htmlFor={explanationId}>
                Giải thích chung / Kiến thức cốt lõi (tùy chọn)
              </FieldLabel>
              <Textarea
                id={explanationId}
                value={draft.explanation}
                onChange={(event) =>
                  onChangeDraft((prev) => ({ ...prev, explanation: event.target.value }))
                }
                placeholder="Tổng hợp kiến thức trọng tâm sau khi người học trả lời..."
                maxLength={QUESTION_EXPLANATION_MAX_LENGTH}
                disabled={disabled}
                aria-invalid={Boolean(errors.explanation)}
                className="min-h-24"
              />
              {errors.explanation ? <FieldError>{errors.explanation}</FieldError> : null}
            </Field>
          </FieldGroup>
        </TabsContent>

        <TabsContent value="preview">
          <QuestionMarkdownPreview
            draft={draft}
            imageUrl={imageUrl}
            explanationImageUrl={explanationImageUrl}
          />
        </TabsContent>
      </Tabs>
    </form>
  )
}
