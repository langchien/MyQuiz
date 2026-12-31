'use client'

import * as React from 'react'
import { SaveIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import { toast } from '@/components/ui/toast'
import { createQuestionAction, updateQuestionAction } from '../actions'
import { deleteTemporaryUpload } from '../image-upload-client'
import {
  convertQuestionDraftType,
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
import {
  MIN_FILL_BLANK_ANSWERS,
  MIN_OPTIONS_PER_QUESTION,
  type EditableQuestion,
  type SupportedQuestionType,
} from '../schemas'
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
  const [uploadingCount, setUploadingCount] = React.useState(0)
  const [isPending, startTransition] = React.useTransition()

  // Keeps latest draft readable synchronously for async image upload callbacks without
  // triggering side effects or sibling setState calls inside React state updaters.
  const draftRef = React.useRef<QuestionDraft>(draft)

  // Tracks newly uploaded managed URLs created during this open sheet session so
  // unsaved or replaced temporary uploads are cleaned up automatically without touching DB-saved images.
  const sessionUploadedUrlsRef = React.useRef<Set<string>>(new Set())

  const isUploading = uploadingCount > 0
  const isBusy = isPending || isUploading

  React.useEffect(() => {
    draftRef.current = draft
  }, [draft])

  React.useEffect(() => {
    onPendingChange(isBusy)
  }, [isBusy, onPendingChange])

  React.useEffect(() => {
    const uploadedSet = sessionUploadedUrlsRef.current
    return () => {
      onDirtyChange(false)
      onPendingChange(false)
      if (uploadedSet.size > 0) {
        const urlsToCleanup = [...uploadedSet]
        uploadedSet.clear()
        for (const url of urlsToCleanup) {
          void deleteTemporaryUpload(url, { keepalive: true })
        }
      }
    }
  }, [onDirtyChange, onPendingChange])

  const handleUploadingChange = React.useCallback((uploading: boolean) => {
    setUploadingCount((prev) => Math.max(0, prev + (uploading ? 1 : -1)))
  }, [])

  const handleUploadedNewUrl = React.useCallback((url: string) => {
    sessionUploadedUrlsRef.current.add(url)
  }, [])

  const commitDraft = React.useCallback(
    (next: QuestionDraft) => {
      draftRef.current = next
      setDraft(next)
      onDirtyChange(isQuestionDraftDirty(initialDraft, next))
      if (hasSubmitted) {
        setErrors(validateQuestionDraftClient(next))
      }
      if (submitError) {
        setSubmitError(null)
      }
    },
    [hasSubmitted, initialDraft, onDirtyChange, submitError],
  )

  const applyDraftUpdate = React.useCallback(
    (updater: (prev: QuestionDraft) => QuestionDraft) => {
      const next = updater(draftRef.current)
      commitDraft(next)
    },
    [commitDraft],
  )

  const handleChangeImageUrl = React.useCallback(
    (field: 'imageUrl' | 'explanationImageUrl', nextUrl: string | null) => {
      const prev = draftRef.current
      const prevUrl = prev[field]
      const otherUrl = field === 'imageUrl' ? prev.explanationImageUrl : prev.imageUrl

      const next: QuestionDraft = { ...prev, [field]: nextUrl }
      commitDraft(next)

      if (
        prevUrl &&
        prevUrl !== nextUrl &&
        prevUrl !== otherUrl &&
        sessionUploadedUrlsRef.current.has(prevUrl)
      ) {
        sessionUploadedUrlsRef.current.delete(prevUrl)
        void deleteTemporaryUpload(prevUrl)
      }
    },
    [commitDraft],
  )

  const handleChangeQuestionType = React.useCallback(
    (nextType: SupportedQuestionType) => {
      setDeletedCorrectWarning(false)
      applyDraftUpdate((prev) => convertQuestionDraftType(prev, nextType))
    },
    [applyDraftUpdate],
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

  const handleToggleCorrectOption = React.useCallback(
    (clientKey: string, checked: boolean) => {
      setDeletedCorrectWarning(false)
      applyDraftUpdate((prev) => ({
        ...prev,
        options: prev.options.map((opt) =>
          opt.clientKey === clientKey ? { ...opt, isCorrect: checked } : opt,
        ),
      }))
    },
    [applyDraftUpdate],
  )

  const handleRemoveOption = React.useCallback(
    (clientKey: string) => {
      const current = draftRef.current
      if (current.type === 'TRUE_FALSE') {
        return
      }
      const minCount =
        current.type === 'FILL_BLANK' ? MIN_FILL_BLANK_ANSWERS : MIN_OPTIONS_PER_QUESTION
      if (current.options.length <= minCount) {
        return
      }
      const removed = current.options.find((opt) => opt.clientKey === clientKey)
      const next: QuestionDraft = {
        ...current,
        options: current.options.filter((opt) => opt.clientKey !== clientKey),
      }
      if (current.type !== 'FILL_BLANK' && removed?.isCorrect) {
        setDeletedCorrectWarning(true)
      }
      commitDraft(next)
    },
    [commitDraft],
  )

  const handleSubmit = () => {
    if (isUploading) {
      return
    }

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

        // Keep URLs that were actually persisted; clean up any leftover temp uploads from this session.
        const persistedUrls = new Set(
          [result.data.imageUrl, result.data.explanationImageUrl].filter((url): url is string =>
            Boolean(url),
          ),
        )
        const unusedTempUrls = [...sessionUploadedUrlsRef.current].filter(
          (url) => !persistedUrls.has(url),
        )
        sessionUploadedUrlsRef.current.clear()
        for (const url of unusedTempUrls) {
          void deleteTemporaryUpload(url)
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
                : 'Nội dung câu hỏi, hình ảnh và đáp án đã được cập nhật vào cơ sở dữ liệu.',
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
      <SheetHeader className="shrink-0 px-6 py-4 pr-14">
        <SheetTitle>{title}</SheetTitle>
        <SheetDescription>{description}</SheetDescription>
      </SheetHeader>

      <Separator />

      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-5 px-6 py-5">
          {contextNotice}
          <QuestionEditorForm
            formId={formId}
            draft={draft}
            activeTab={activeTab}
            onActiveTabChange={setActiveTab}
            errors={errors}
            deletedCorrectWarning={deletedCorrectWarning}
            disabled={isPending}
            submitError={submitError}
            onChangeQuestionType={handleChangeQuestionType}
            onChangeDraft={applyDraftUpdate}
            onChangeImageUrl={handleChangeImageUrl}
            onUploadedNewUrl={handleUploadedNewUrl}
            onUploadingChange={handleUploadingChange}
            onSelectCorrectOption={handleSelectCorrectOption}
            onToggleCorrectOption={handleToggleCorrectOption}
            onRemoveOption={handleRemoveOption}
            onSubmit={handleSubmit}
          />
        </div>
      </ScrollArea>

      <Separator />

      <SheetFooter className="bg-popover mt-0 shrink-0 flex-row items-center justify-between gap-3 px-6 py-4">
        <span className="text-muted-foreground text-xs">
          {isUploading
            ? 'Đang tải hình ảnh lên...'
            : isDirty
              ? 'Có thay đổi chưa lưu'
              : 'Chưa có thay đổi'}
        </span>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" onClick={onRequestClose} disabled={isBusy}>
            Hủy
          </Button>
          <Button type="submit" form={formId} disabled={isBusy}>
            {isBusy ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <SaveIcon data-icon="inline-start" aria-hidden="true" />
            )}
            {isUploading ? 'Đang tải ảnh...' : mode === 'create' ? 'Thêm câu hỏi' : 'Lưu thay đổi'}
          </Button>
        </div>
      </SheetFooter>
    </div>
  )
}
