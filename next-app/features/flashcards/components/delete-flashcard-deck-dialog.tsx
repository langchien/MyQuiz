'use client'

import * as React from 'react'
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
import { FieldError } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import { toast } from '@/components/ui/toast'
import { deleteFlashcardDeckAction } from '../actions'
import type { FlashcardDeckMutationData } from '../schemas'

export interface DeleteFlashcardDeckTarget {
  id: string
  title: string
  folderId: string
}

export interface DeleteFlashcardDeckDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  target: DeleteFlashcardDeckTarget | null
  onDeleted?: (deleted: FlashcardDeckMutationData) => void
}

function DeleteFlashcardDeckBody({
  target,
  onClose,
  onDeleted,
}: {
  target: DeleteFlashcardDeckTarget
  onClose: () => void
  onDeleted?: (deleted: FlashcardDeckMutationData) => void
}) {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [isPending, startTransition] = React.useTransition()

  const handleConfirm = () => {
    setErrorMessage(null)
    startTransition(async () => {
      const result = await deleteFlashcardDeckAction({ deckId: target.id })
      if (!result.ok) {
        setErrorMessage(result.error)
        return
      }
      toast.add({
        type: 'success',
        title: 'Đã xóa bộ thẻ Flashcard',
        description: `Bộ thẻ "${result.data.title}" đã được xóa khỏi thư mục.`,
      })
      onDeleted?.(result.data)
      onClose()
    })
  }

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>Xóa bộ thẻ &ldquo;{target.title}&rdquo;?</AlertDialogTitle>
        <AlertDialogDescription>
          Toàn bộ thẻ Flashcard và lịch ôn SRS bên trong bộ thẻ này sẽ bị xóa vĩnh viễn. Các bộ đề
          trắc nghiệm và thư mục khác không bị ảnh hưởng.
        </AlertDialogDescription>
      </AlertDialogHeader>

      {errorMessage ? <FieldError>{errorMessage}</FieldError> : null}

      <AlertDialogFooter>
        <AlertDialogCancel disabled={isPending}>Hủy</AlertDialogCancel>
        <AlertDialogAction variant="destructive" onClick={handleConfirm} disabled={isPending}>
          {isPending ? <Spinner data-icon="inline-start" /> : null}
          Xóa bộ thẻ
        </AlertDialogAction>
      </AlertDialogFooter>
    </>
  )
}

export function DeleteFlashcardDeckDialog({
  open,
  onOpenChange,
  target,
  onDeleted,
}: DeleteFlashcardDeckDialogProps) {
  const bodyKey = target ? `${target.id}-${open ? 'open' : 'closed'}` : 'empty'

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        {open && target ? (
          <DeleteFlashcardDeckBody
            key={bodyKey}
            target={target}
            onClose={() => onOpenChange(false)}
            onDeleted={onDeleted}
          />
        ) : null}
      </AlertDialogContent>
    </AlertDialog>
  )
}
