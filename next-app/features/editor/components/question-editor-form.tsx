'use client'

import * as React from 'react'
import { AlertCircleIcon, EyeIcon, PencilIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from '@/components/ui/field'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/components/ui/toast'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { formatImageByteSize } from '@/lib/image-upload-config'
import {
  QUESTION_TYPE_META,
  SUPPORTED_QUESTION_TYPES,
  isSupportedQuestionType,
  type SupportedQuestionType,
} from '@/lib/question-types'
import { extractPastedImageFile, uploadQuestionImage } from '../image-upload-client'
import {
  createEmptyOptionDraft,
  moveItemToIndex,
  type QuestionDraft,
  type QuestionDraftValidationErrors,
} from '../reorder'
import {
  MAX_FILL_BLANK_ANSWERS,
  MAX_OPTIONS_PER_QUESTION,
  QUESTION_CONTENT_MAX_LENGTH,
  QUESTION_EXPLANATION_MAX_LENGTH,
  QUESTION_HINT_MAX_LENGTH,
} from '../schemas'
import { QuestionFillBlankEditor } from './question-fill-blank-editor'
import { QuestionImageField } from './question-image-field'
import { QuestionMarkdownPreview } from './question-markdown-preview'
import { QuestionOptionsEditor } from './question-options-editor'

export interface QuestionEditorFormProps {
  formId: string
  draft: QuestionDraft
  activeTab: 'edit' | 'preview'
  onActiveTabChange: (tab: 'edit' | 'preview') => void
  errors: QuestionDraftValidationErrors
  deletedCorrectWarning: boolean
  disabled?: boolean
  submitError?: string | null
  onChangeQuestionType: (nextType: SupportedQuestionType) => void
  onChangeDraft: (updater: (prev: QuestionDraft) => QuestionDraft) => void
  onChangeImageUrl: (field: 'imageUrl' | 'explanationImageUrl', nextUrl: string | null) => void
  onUploadedNewUrl: (url: string) => void
  onUploadingChange: (uploading: boolean) => void
  onSelectCorrectOption: (clientKey: string) => void
  onToggleCorrectOption: (clientKey: string, checked: boolean) => void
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
  disabled = false,
  submitError = null,
  onChangeQuestionType,
  onChangeDraft,
  onChangeImageUrl,
  onUploadedNewUrl,
  onUploadingChange,
  onSelectCorrectOption,
  onToggleCorrectOption,
  onRemoveOption,
  onSubmit,
}: QuestionEditorFormProps) {
  const typeLabelId = React.useId()
  const contentId = React.useId()
  const hintId = React.useId()
  const explanationId = React.useId()
  const [pastingField, setPastingField] = React.useState<'imageUrl' | 'explanationImageUrl' | null>(
    null,
  )

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSubmit()
  }

  const handleTextareaImagePaste = async (
    event: React.ClipboardEvent<HTMLTextAreaElement>,
    targetField: 'imageUrl' | 'explanationImageUrl',
  ) => {
    if (disabled || pastingField !== null) return
    const imageFile = extractPastedImageFile(event.clipboardData, { ignoreIfPlainText: true })
    if (!imageFile) return

    event.preventDefault()
    setPastingField(targetField)
    onUploadingChange(true)

    try {
      const result = await uploadQuestionImage(imageFile)
      if (!result.ok) {
        toast.add({
          type: 'error',
          title: 'Không thể dán hình ảnh từ clipboard',
          description: result.error,
        })
        return
      }

      onUploadedNewUrl(result.data.url)
      onChangeImageUrl(targetField, result.data.url)
      toast.add({
        type: 'success',
        title:
          targetField === 'imageUrl'
            ? 'Đã dán ảnh minh họa câu hỏi'
            : 'Đã dán ảnh minh họa giải thích',
        description: `${formatImageByteSize(result.data.size)} · Đã tự động gắn vào câu hỏi.`,
      })
    } finally {
      setPastingField(null)
      onUploadingChange(false)
    }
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
            <Field data-disabled={disabled}>
              <FieldTitle id={typeLabelId}>Dạng câu hỏi</FieldTitle>
              <ToggleGroup
                value={[draft.type]}
                disabled={disabled}
                onValueChange={(values) => {
                  const next = values[0]
                  if (typeof next === 'string' && isSupportedQuestionType(next)) {
                    onChangeQuestionType(next)
                  }
                }}
                variant="outline"
                size="sm"
                className="flex flex-wrap"
                aria-labelledby={typeLabelId}
              >
                {SUPPORTED_QUESTION_TYPES.map((type) => (
                  <ToggleGroupItem key={type} value={type}>
                    {QUESTION_TYPE_META[type].shortLabel}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              <FieldDescription>{QUESTION_TYPE_META[draft.type].description}</FieldDescription>
            </Field>

            <Field data-invalid={Boolean(errors.content)}>
              <FieldLabel htmlFor={contentId}>Nội dung câu hỏi</FieldLabel>
              <Textarea
                id={contentId}
                value={draft.content}
                onChange={(event) =>
                  onChangeDraft((prev) => ({ ...prev, content: event.target.value }))
                }
                onPaste={(event) => {
                  void handleTextareaImagePaste(event, 'imageUrl')
                }}
                placeholder={
                  draft.type === 'FILL_BLANK'
                    ? 'Nhập nội dung câu hỏi điền từ (có thể dùng ____ để đánh dấu chỗ trống)...'
                    : 'Nhập nội dung câu hỏi (hỗ trợ Markdown, khối code, tiếng Nhật)...'
                }
                maxLength={QUESTION_CONTENT_MAX_LENGTH}
                disabled={disabled}
                aria-invalid={Boolean(errors.content)}
                className="min-h-24"
              />
              <FieldDescription>
                Hỗ trợ Markdown (**in đậm**, `inline code`, khối code, bảng). Bạn cũng có thể nhấn{' '}
                <KbdGroup className="align-middle">
                  <Kbd>Ctrl</Kbd>
                  <Kbd>V</Kbd>
                </KbdGroup>{' '}
                ảnh chụp màn hình trực tiếp tại đây để đính kèm ảnh câu hỏi.
              </FieldDescription>
              {errors.content ? <FieldError>{errors.content}</FieldError> : null}
            </Field>

            <QuestionImageField
              label="Hình ảnh minh họa câu hỏi (tùy chọn)"
              imageAlt="Hình ảnh minh họa câu hỏi"
              value={draft.imageUrl}
              error={errors.imageUrl}
              disabled={disabled}
              isExternalUploading={pastingField === 'imageUrl'}
              onChange={(nextUrl) => onChangeImageUrl('imageUrl', nextUrl)}
              onUploadedNewUrl={onUploadedNewUrl}
              onUploadingChange={onUploadingChange}
            />

            {draft.type === 'FILL_BLANK' ? (
              <QuestionFillBlankEditor
                answers={draft.options}
                caseSensitive={draft.caseSensitive}
                disabled={disabled}
                optionsError={errors.options}
                optionErrors={errors.optionErrors}
                onChangeCaseSensitive={(caseSensitive) =>
                  onChangeDraft((prev) => ({ ...prev, caseSensitive }))
                }
                onChangeAnswerText={(clientKey, text) =>
                  onChangeDraft((prev) => ({
                    ...prev,
                    options: prev.options.map((opt) =>
                      opt.clientKey === clientKey ? { ...opt, text } : opt,
                    ),
                  }))
                }
                onMoveAnswer={(fromIndex, toIndex) =>
                  onChangeDraft((prev) => ({
                    ...prev,
                    options: moveItemToIndex(prev.options, fromIndex, toIndex),
                  }))
                }
                onRemoveAnswer={onRemoveOption}
                onAddAnswer={() =>
                  onChangeDraft((prev) => {
                    if (prev.options.length >= MAX_FILL_BLANK_ANSWERS) {
                      return prev
                    }
                    return {
                      ...prev,
                      options: [
                        ...prev.options,
                        createEmptyOptionDraft(undefined, { isCorrect: true }),
                      ],
                    }
                  })
                }
              />
            ) : (
              <QuestionOptionsEditor
                questionType={draft.type}
                options={draft.options}
                disabled={disabled}
                optionsError={errors.options}
                optionErrors={errors.optionErrors}
                deletedCorrectWarning={deletedCorrectWarning}
                onSelectCorrect={onSelectCorrectOption}
                onToggleCorrect={onToggleCorrectOption}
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
            )}

            <Separator />

            <Field data-invalid={Boolean(errors.hint)}>
              <FieldLabel htmlFor={hintId}>Gợi ý (tùy chọn)</FieldLabel>
              <Textarea
                id={hintId}
                value={draft.hint}
                onChange={(event) =>
                  onChangeDraft((prev) => ({ ...prev, hint: event.target.value }))
                }
                placeholder="Gợi ý ngắn giúp người học tự suy luận trước khi trả lời..."
                maxLength={QUESTION_HINT_MAX_LENGTH}
                disabled={disabled}
                aria-invalid={Boolean(errors.hint)}
                className="min-h-16"
              />
              {errors.hint ? <FieldError>{errors.hint}</FieldError> : null}
            </Field>

            <Field data-invalid={Boolean(errors.explanation)}>
              <FieldLabel htmlFor={explanationId}>
                Giải thích chung / Kiến thức cốt lõi{' '}
                {draft.type === 'FILL_BLANK' ? '(khuyến nghị)' : '(tùy chọn)'}
              </FieldLabel>
              <Textarea
                id={explanationId}
                value={draft.explanation}
                onChange={(event) =>
                  onChangeDraft((prev) => ({ ...prev, explanation: event.target.value }))
                }
                onPaste={(event) => {
                  void handleTextareaImagePaste(event, 'explanationImageUrl')
                }}
                placeholder="Tổng hợp kiến thức trọng tâm sau khi người học trả lời..."
                maxLength={QUESTION_EXPLANATION_MAX_LENGTH}
                disabled={disabled}
                aria-invalid={Boolean(errors.explanation)}
                className="min-h-24"
              />
              <FieldDescription>
                Bạn cũng có thể nhấn{' '}
                <KbdGroup className="align-middle">
                  <Kbd>Ctrl</Kbd>
                  <Kbd>V</Kbd>
                </KbdGroup>{' '}
                ảnh trực tiếp tại đây để gắn ảnh minh họa cho phần giải thích.
              </FieldDescription>
              {errors.explanation ? <FieldError>{errors.explanation}</FieldError> : null}
            </Field>

            <QuestionImageField
              label="Hình ảnh minh họa giải thích (tùy chọn)"
              imageAlt="Hình ảnh minh họa giải thích"
              value={draft.explanationImageUrl}
              error={errors.explanationImageUrl}
              disabled={disabled}
              isExternalUploading={pastingField === 'explanationImageUrl'}
              onChange={(nextUrl) => onChangeImageUrl('explanationImageUrl', nextUrl)}
              onUploadedNewUrl={onUploadedNewUrl}
              onUploadingChange={onUploadingChange}
            />
          </FieldGroup>
        </TabsContent>

        <TabsContent value="preview">
          <QuestionMarkdownPreview
            draft={draft}
            imageUrl={draft.imageUrl}
            explanationImageUrl={draft.explanationImageUrl}
          />
        </TabsContent>
      </Tabs>
    </form>
  )
}
