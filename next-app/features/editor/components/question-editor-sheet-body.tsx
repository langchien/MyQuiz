'use client'

import * as React from 'react'
import { SaveIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import { toast } from '@/components/ui/toast'
import { createQuestionAction, updateQuestionAction } from '../actions'
import {
  createEmptyQuestionDraft,
  draftToQuestionPayload,
  hasQuestionDraftErrors,
  isQuestionDraftDirty,
  questionToDraft,
  validateQuestionDraftClient,
  type DraftSourceQuestion,
  type QuestionDraft,
  type QuestionDraftValidationErrors,
} from '../reorder'
import { MIN_OPTIONS_PER_QUESTION, type EditableQuestion } from '../schemas'
import { QuestionEditorForm } from './question-editor-form'

export type QuickEditQuestionTarget = DraftSourceQuestion & {
  id: string
  imageUrl?: string | null
  explanationImageUrl?: string | null
}

const EMPTY_ERRORS: QuestionDraftValidationErrors = { optionErrors: {} }

export interface QuestionEditorSheetBodyProps {
  mode: 'create' | 'edit'
  quizSetId?: string
  question?: QuickEditQuestionTarget | null
  title: string
  description: string
  contextNotice?: React.ReactNode
  suppressSuccessToast: boolean
  onDirtyChange: (dirty: boolean) => void
  onPendingChange: (pending: boolean) => void
  onRequestClose: () => void
  onSavedSuccess: (saved: EditableQuestion) => void
}

export function QuestionEditorSheetBody({
  mode,
  quizSetId,
  question,
  title,
  description,
  contextNotice,
  suppressSuccessToast,
  onDirtyChange,
  onPendingChange,
  onRequestClose,
  onSavedSuccess,
}: QuestionEditorSheetBodyProps) {
  const formId = React.useId()
  const [initialDraft] = React.useState<QuestionDraft>(() =>
    mode === 'edit' && question ? questionToDraft(question) : createEmptyQuestionDraft(),
  )
  const [draft, setDraft] = React.useState<QuestionDraft>(initialDraft)
  const [activeTab, setActiveTab] = React.useState<'edit' | 'preview'>('edit')
  const [errors, setErrors] = React.useState<QuestionDraftValidationErrors>(EMPTY_ERRORS)
  const [hasSubmitted, setHasSubmitted] = React.useState(false)
  const [deletedCorrectWarning, setDeletedCorrectWarning] = React.useState(false)
  const [submitError, setSubmitError] = React.useState<string | null>(null)
  const [isPending, startTransition] = React.useTransition()

  React.useEffect(() => {
    return () => {
      onDirtyChange(false)
      onPendingChange(false)
    }
  }, [onDirtyChange, onPendingChange])

  const applyDraftUpdate = React.useCallback(
    (updater: (prev: QuestionDraft) => QuestionDraft) => {
      const next = updater(draft)
      setDraft(next)
      onDirtyChange(isQuestionDraftDirty(initialDraft, next))
      if (hasSubmitted) {
        setErrors(validateQuestionDraftClient(next))
      }
      if (submitError) {
        setSubmitError(null)
      }
    },
    [draft, hasSubmitted, initialDraft, onDirtyChange, submitError],
  )

  const handleSelectCorrectOption = React.useCallback(
    (clientKey: string) => {
      setDeletedCorrectWarning(false)
      applyDraftUpdate((prev) => ({
        ...prev,
        options: prev.options.map((opt) => ({
          ...opt,
          isCorrect: opt.clientKey === clientKey,
        })),
      }))
    },
    [applyDraftUpdate],
  )

  const handleRemoveOption = React.useCallback(
    (clientKey: string) => {
      if (draft.options.length <= MIN_OPTIONS_PER_QUESTION) {
        return
      }
      const removed = draft.options.find((opt) => opt.clientKey === clientKey)
      const next: QuestionDraft = {
        ...draft,
        options: draft.options.filter((opt) => opt.clientKey !== clientKey),
      }
      setDraft(next)
      if (removed?.isCorrect) {
        setDeletedCorrectWarning(true)
      }
      onDirtyChange(isQuestionDraftDirty(initialDraft, next))
      if (hasSubmitted) {
        setErrors(validateQuestionDraftClient(next))
      }
      if (submitError) {
        setSubmitError(null)
      }
    },
    [draft, hasSubmitted, initialDraft, onDirtyChange, submitError],
  )

  const handleSubmit = () => {
    const nextErrors = validateQuestionDraftClient(draft)
    setErrors(nextErrors)
    setHasSubmitted(true)

    if (hasQuestionDraftErrors(nextErrors)) {
      setActiveTab('edit')
      setSubmitError('Vui lòng kiểm tra lại các trường thông tin được đánh dấu lỗi.')
      return
    }

    setSubmitError(null)
    const payload = draftToQuestionPayload(draft)
    onPendingChange(true)

    startTransition(async () => {
      try {
        const result =
          mode === 'create'
            ? quizSetId
              ? await createQuestionAction({ ...payload, quizSetId })
              : {
                  ok: false as const,
                  code: 'VALIDATION_ERROR' as const,
                  error: 'Thiếu mã bộ đề để thêm câu hỏi.',
                }
            : question
              ? await updateQuestionAction({ ...payload, questionId: question.id })
              : {
                  ok: false as const,
                  code: 'QUESTION_NOT_FOUND' as const,
                  error: 'Không tìm thấy câu hỏi cần cập nhật.',
                }

        if (!result.ok) {
          setSubmitError(result.error)
          toast.add({
            type: 'error',
            title: mode === 'create' ? 'Không thể thêm câu hỏi' : 'Không thể cập nhật câu hỏi',
            description: result.error,
          })
          return
        }

        onDirtyChange(false)
        onPendingChange(false)
        if (!suppressSuccessToast) {
          toast.add({
            type: 'success',
            title: mode === 'create' ? 'Đã thêm câu hỏi mới' : 'Đã lưu thay đổi câu hỏi',
            description:
              mode === 'create'
                ? 'Câu hỏi đã được thêm vào cuối bộ đề.'
                : 'Nội dung câu hỏi và đáp án đã được cập nhật vào cơ sở dữ liệu.',
          })
        }
        onSavedSuccess(result.data)
      } catch {
        const fallbackMessage =
          'Không thể kết nối máy chủ để lưu câu hỏi. Vui lòng kiểm tra kết nối và thử lại.'
        setSubmitError(fallbackMessage)
        toast.add({
          type: 'error',
          title: mode === 'create' ? 'Không thể thêm câu hỏi' : 'Không thể cập nhật câu hỏi',
          description: fallbackMessage,
        })
      } finally {
        onPendingChange(false)
      }
    })
  }

  const isDirty = isQuestionDraftDirty(initialDraft, draft)

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <SheetHeader className="border-border shrink-0 border-b px-6 py-4 pr-14">
        <SheetTitle>{title}</SheetTitle>
        <SheetDescription>{description}</SheetDescription>
      </SheetHeader>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        <div className="flex flex-col gap-5">
          {contextNotice}
          <QuestionEditorForm
            formId={formId}
            draft={draft}
            activeTab={activeTab}
            onActiveTabChange={setActiveTab}
            errors={errors}
            deletedCorrectWarning={deletedCorrectWarning}
            imageUrl={mode === 'edit' ? (question?.imageUrl ?? null) : null}
            explanationImageUrl={mode === 'edit' ? (question?.explanationImageUrl ?? null) : null}
            disabled={isPending}
            submitError={submitError}
            onChangeDraft={applyDraftUpdate}
            onSelectCorrectOption={handleSelectCorrectOption}
            onRemoveOption={handleRemoveOption}
            onSubmit={handleSubmit}
          />
        </div>
      </div>

      <SheetFooter className="border-border bg-popover mt-0 shrink-0 flex-row items-center justify-between gap-3 border-t px-6 py-4">
        <span className="text-muted-foreground text-xs">
          {isDirty ? 'Có thay đổi chưa lưu' : 'Chưa có thay đổi'}
        </span>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" onClick={onRequestClose} disabled={isPending}>
            Hủy
          </Button>
          <Button type="submit" form={formId} disabled={isPending}>
            {isPending ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <SaveIcon data-icon="inline-start" aria-hidden="true" />
            )}
            {mode === 'create' ? 'Thêm câu hỏi' : 'Lưu thay đổi'}
          </Button>
        </div>
      </SheetFooter>
    </div>
  )
}
