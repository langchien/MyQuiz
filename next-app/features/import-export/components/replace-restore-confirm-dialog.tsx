'use client'

import * as React from 'react'
import { DownloadIcon, ShieldAlertIcon } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { REPLACE_CONFIRM_PHRASE, type BackupOverviewStats } from '../export-schemas'
import { downloadJsonExport, getFullBackupExportUrl } from '../public-client'

export interface ReplaceRestoreConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentStats: BackupOverviewStats
  isSubmitting: boolean
  onConfirmReplace: () => void
}

export function ReplaceRestoreConfirmDialog({
  open,
  onOpenChange,
  currentStats,
  isSubmitting,
  onConfirmReplace,
}: ReplaceRestoreConfirmDialogProps) {
  const inputId = React.useId()
  const [confirmText, setConfirmText] = React.useState('')
  const [prevOpen, setPrevOpen] = React.useState(open)
  const [isDownloadingBackup, setIsDownloadingBackup] = React.useState(false)

  if (open !== prevOpen) {
    setPrevOpen(open)
    if (!open) {
      setConfirmText('')
    }
  }

  const isPhraseMatched = confirmText.trim().toUpperCase() === REPLACE_CONFIRM_PHRASE.toUpperCase()

  const handleDownloadCurrentBackup = async () => {
    setIsDownloadingBackup(true)
    try {
      await downloadJsonExport(getFullBackupExportUrl(), {
        fallbackFilename: 'geminiquiz-backup-before-replace.json',
        successTitle: 'Đã tải bản sao lưu hiện tại',
      })
    } finally {
      setIsDownloadingBackup(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive">
            <ShieldAlertIcon aria-hidden="true" />
          </AlertDialogMedia>
          <AlertDialogTitle className="text-destructive">
            Xác nhận thay thế toàn bộ dữ liệu
          </AlertDialogTitle>
          <AlertDialogDescription>
            Hành động này sẽ <strong>xóa toàn bộ dữ liệu hiện tại</strong> trong cơ sở dữ liệu (
            {currentStats.folders} thư mục, {currentStats.quizSets} bộ đề, {currentStats.questions}{' '}
            câu hỏi, {currentStats.flashcardDecks} bộ thẻ Flashcard, {currentStats.flashcards} thẻ,{' '}
            {currentStats.tags} Tag và {currentStats.quizAttempts} phiên lịch sử làm bài) rồi khôi
            phục lại hoàn toàn từ tệp sao lưu đã chọn.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="flex flex-col gap-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full justify-center"
            onClick={handleDownloadCurrentBackup}
            disabled={isDownloadingBackup || isSubmitting}
          >
            {isDownloadingBackup ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <DownloadIcon data-icon="inline-start" aria-hidden="true" />
            )}
            Tải bản sao lưu hiện tại trước khi thay thế
          </Button>

          <FieldGroup>
            <Field data-disabled={isSubmitting}>
              <FieldLabel htmlFor={inputId}>
                Nhập <span className="font-mono font-semibold">{REPLACE_CONFIRM_PHRASE}</span> để xác
                nhận
              </FieldLabel>
              <Input
                id={inputId}
                value={confirmText}
                onChange={(event) => setConfirmText(event.target.value)}
                placeholder={REPLACE_CONFIRM_PHRASE}
                autoComplete="off"
                disabled={isSubmitting}
                className="font-mono"
              />
              <FieldDescription>
                Toàn bộ thao tác chạy trong một PostgreSQL transaction: nếu xảy ra lỗi, dữ liệu cũ sẽ
                được hoàn tác an toàn.
              </FieldDescription>
            </Field>
          </FieldGroup>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isSubmitting}>Hủy</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={!isPhraseMatched || isSubmitting}
            onClick={onConfirmReplace}
          >
            {isSubmitting ? <Spinner data-icon="inline-start" /> : null}
            Xác nhận thay thế toàn bộ
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
