'use client'

import * as React from 'react'
import { InfoIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import type { EditableQuestion } from '../schemas'
import { QuestionEditorSheetBody, type QuickEditQuestionTarget } from './question-editor-sheet-body'

export type { QuickEditQuestionTarget }

export interface QuestionEditorSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: 'create' | 'edit'
  quizSetId?: string
  question?: QuickEditQuestionTarget | null
  title?: string
  description?: string
  contextNotice?: React.ReactNode
  suppressSuccessToast?: boolean
  onSaved: (saved: EditableQuestion) => void
}

export function QuestionEditorSheet({
  open,
  onOpenChange,
  mode,
  quizSetId,
  question = null,
  title,
  description,
  contextNotice,
  suppressSuccessToast = false,
  onSaved,
}: QuestionEditorSheetProps) {
  const [confirmDiscardOpen, setConfirmDiscardOpen] = React.useState(false)
  const isDirtyRef = React.useRef(false)
  const isPendingRef = React.useRef(false)

  const handleDirtyChange = React.useCallback((dirty: boolean) => {
    isDirtyRef.current = dirty
  }, [])

  const handlePendingChange = React.useCallback((pending: boolean) => {
    isPendingRef.current = pending
  }, [])

  const handleSheetOpenChange = (nextOpen: boolean, eventDetails?: { cancel?: () => void }) => {
    if (nextOpen) {
      onOpenChange(true)
      return
    }
    if (isPendingRef.current) {
      eventDetails?.cancel?.()
      return
    }
    if (isDirtyRef.current) {
      eventDetails?.cancel?.()
      setConfirmDiscardOpen(true)
      return
    }
    onOpenChange(false)
  }

  const handleRequestClose = React.useCallback(() => {
    if (isPendingRef.current) return
    if (isDirtyRef.current) {
      setConfirmDiscardOpen(true)
      return
    }
    onOpenChange(false)
  }, [onOpenChange])

  const handleConfirmDiscard = () => {
    setConfirmDiscardOpen(false)
    isDirtyRef.current = false
    onOpenChange(false)
  }

  const handleSavedSuccess = React.useCallback(
    (saved: EditableQuestion) => {
      isDirtyRef.current = false
      setConfirmDiscardOpen(false)
      onSaved(saved)
      onOpenChange(false)
    },
    [onOpenChange, onSaved],
  )

  const resolvedTitle = title ?? (mode === 'create' ? 'Thêm câu hỏi mới' : 'Chỉnh sửa câu hỏi')
  const resolvedDescription =
    description ??
    (mode === 'create'
      ? 'Chọn dạng câu hỏi (1 đáp án, nhiều đáp án, điền từ hoặc Đúng/Sai) và soạn nội dung.'
      : 'Chỉnh sửa trực tiếp câu hỏi, đáp án và giải thích mà không làm mất lịch sử học tập.')

  const bodyKey = `${mode}-${mode === 'edit' ? (question?.id ?? 'none') : (quizSetId ?? 'new')}`

  return (
    <>
      <Sheet open={open} onOpenChange={handleSheetOpenChange}>
        <SheetContent
          side="right"
          className="w-full p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl"
        >
          {open ? (
            <QuestionEditorSheetBody
              key={bodyKey}
              mode={mode}
              quizSetId={quizSetId}
              question={question}
              title={resolvedTitle}
              description={resolvedDescription}
              contextNotice={contextNotice}
              suppressSuccessToast={suppressSuccessToast}
              onDirtyChange={handleDirtyChange}
              onPendingChange={handlePendingChange}
              onRequestClose={handleRequestClose}
              onSavedSuccess={handleSavedSuccess}
            />
          ) : null}
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirmDiscardOpen} onOpenChange={setConfirmDiscardOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hủy các thay đổi chưa lưu?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn đang có nội dung chỉnh sửa chưa được lưu. Nếu đóng ngay bây giờ, các thay đổi vừa
              nhập sẽ bị mất.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Tiếp tục chỉnh sửa</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleConfirmDiscard}>
              Bỏ thay đổi
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

export interface QuickEditQuestionSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  question: QuickEditQuestionTarget | null
  context: 'in_progress' | 'summary'
  isCurrentQuestionAnswered?: boolean
  suppressSuccessToast?: boolean
  onSaved: (saved: EditableQuestion) => void
}

export function QuickEditQuestionSheet({
  open,
  onOpenChange,
  question,
  context,
  isCurrentQuestionAnswered = false,
  suppressSuccessToast = false,
  onSaved,
}: QuickEditQuestionSheetProps) {
  const contextNotice =
    context === 'in_progress' && isCurrentQuestionAnswered ? (
      <Alert className="border-warning/40 bg-warning/10">
        <InfoIcon className="text-warning" />
        <AlertTitle>Câu hỏi này đã được trả lời trong phiên hiện tại</AlertTitle>
        <AlertDescription className="text-foreground">
          Nếu đổi đáp án đúng hoặc cấu hình chấm điểm, kết quả câu này sẽ tự tính lại ngay. Nếu đổi
          sang dạng câu hỏi khác hoặc xóa phương án bạn vừa chọn, câu sẽ mở khóa để bạn làm lại.
        </AlertDescription>
      </Alert>
    ) : context === 'summary' ? (
      <Alert className="border-border bg-muted/40">
        <InfoIcon className="text-muted-foreground" />
        <AlertTitle>Cập nhật đề gốc &amp; nguồn làm lại</AlertTitle>
        <AlertDescription>
          Thay đổi sẽ cập nhật đề gốc, danh sách xem lại và dữ liệu cho các lượt làm lại tiếp theo;
          điểm số của lịch sử lần làm bài đã lưu sẽ giữ nguyên.
        </AlertDescription>
      </Alert>
    ) : null

  return (
    <QuestionEditorSheet
      open={open}
      onOpenChange={onOpenChange}
      mode="edit"
      question={question}
      title="Sửa nhanh câu hỏi"
      description="Cập nhật ngay lỗi chính tả, đáp án hoặc giải thích mà không làm gián đoạn phiên luyện tập."
      contextNotice={contextNotice}
      suppressSuccessToast={suppressSuccessToast}
      onSaved={onSaved}
    />
  )
}
