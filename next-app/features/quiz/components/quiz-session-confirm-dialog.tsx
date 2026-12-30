'use client'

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

export type PendingAction =
  | null
  | { kind: 'exit' }
  | { kind: 'restart'; nextShuffle: boolean }
  | { kind: 'restart-full' }
  | { kind: 'toggle-shuffle'; nextShuffle: boolean }
  | { kind: 'setup' }

export function getConfirmDialogCopy(
  action: PendingAction,
  answered: number,
  total: number,
  exitLabel?: string,
) {
  const progress = `${answered}/${total} câu`
  switch (action?.kind) {
    case 'exit':
      return {
        title: 'Thoát phiên làm bài?',
        description: `Bạn đã trả lời ${progress}. Nếu rời đi lúc này, tiến độ của phiên làm bài tạm thời sẽ không được lưu.`,
        confirmLabel: exitLabel ?? 'Thoát về bộ đề',
      }
    case 'setup':
      return {
        title: 'Về màn hình thiết lập?',
        description: `Bạn đã trả lời ${progress}. Quay lại màn hình thiết lập sẽ hủy tiến độ phiên làm bài hiện tại.`,
        confirmLabel: 'Về màn hình thiết lập',
      }
    case 'restart-full':
      return {
        title: 'Làm lại toàn bộ bộ đề?',
        description: `Bạn đã trả lời ${progress}. Chuyển sang làm lại toàn bộ bộ đề sẽ xóa tiến độ phiên rút gọn hiện tại.`,
        confirmLabel: 'Làm lại toàn bộ',
      }
    case 'toggle-shuffle':
      return {
        title: action.nextShuffle
          ? 'Bật đảo thứ tự câu hỏi và bắt đầu lại?'
          : 'Tắt đảo thứ tự câu hỏi và bắt đầu lại?',
        description: `Bạn đã trả lời ${progress}. Đổi chế độ đảo thứ tự câu hỏi sẽ hủy tiến độ hiện tại để tạo phiên mới.`,
        confirmLabel: action.nextShuffle ? 'Bật & làm lại' : 'Tắt & làm lại',
      }
    default:
      return {
        title: 'Bắt đầu lại phiên làm bài?',
        description: `Bạn đã trả lời ${progress}. Bắt đầu lại sẽ xóa tiến độ hiện tại và trộn lại phương án cho phiên mới.`,
        confirmLabel: 'Bắt đầu lại',
      }
  }
}

export interface QuizSessionConfirmDialogProps {
  pendingAction: PendingAction
  answeredCount: number
  totalQuestions: number
  exitLabel?: string
  onCancel: () => void
  onConfirm: () => void
}

export function QuizSessionConfirmDialog({
  pendingAction,
  answeredCount,
  totalQuestions,
  exitLabel,
  onCancel,
  onConfirm,
}: QuizSessionConfirmDialogProps) {
  const dialogCopy = getConfirmDialogCopy(pendingAction, answeredCount, totalQuestions, exitLabel)

  return (
    <AlertDialog
      open={pendingAction !== null}
      onOpenChange={(open) => {
        if (!open) {
          onCancel()
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{dialogCopy.title}</AlertDialogTitle>
          <AlertDialogDescription>{dialogCopy.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Tiếp tục làm bài</AlertDialogCancel>
          <AlertDialogAction
            variant={pendingAction?.kind === 'exit' ? 'destructive' : 'default'}
            onClick={onConfirm}
          >
            {dialogCopy.confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
