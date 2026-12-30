'use client'

import * as React from 'react'
import { AlertCircleIcon } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { toast } from '@/components/ui/toast'
import type { FolderTreeNode } from '@/features/folders/schemas'
import { flattenFolderOptions } from '@/features/folders/tree'
import { moveFlashcardDeckAction } from '../actions'

export interface MoveFlashcardDeckTarget {
  id: string
  title: string
  currentFolderId: string
}

export interface MoveFlashcardDeckDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tree: FolderTreeNode[]
  target: MoveFlashcardDeckTarget | null
  onMoved?: (destinationFolderId: string) => void
}

function MoveFlashcardDeckBody({
  tree,
  target,
  onClose,
  onMoved,
}: {
  tree: FolderTreeNode[]
  target: MoveFlashcardDeckTarget
  onClose: () => void
  onMoved?: (destinationFolderId: string) => void
}) {
  const selectId = React.useId()
  const [selectedFolderId, setSelectedFolderId] = React.useState<string | null>(
    target.currentFolderId,
  )
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [isPending, startTransition] = React.useTransition()

  const selectItems = React.useMemo(
    () =>
      flattenFolderOptions(tree).map((option) => ({
        label: option.pathLabel,
        value: option.id,
        disabled: option.disabled,
      })),
    [tree],
  )

  const isUnchanged = selectedFolderId === target.currentFolderId
  const hasAlternative = selectItems.some(
    (item) => !item.disabled && item.value !== target.currentFolderId,
  )

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedFolderId) {
      setErrorMessage('Vui lòng chọn thư mục đích.')
      return
    }
    if (isUnchanged) {
      onClose()
      return
    }

    setErrorMessage(null)
    startTransition(async () => {
      const result = await moveFlashcardDeckAction({
        deckId: target.id,
        targetFolderId: selectedFolderId,
      })
      if (!result.ok) {
        setErrorMessage(result.error)
        return
      }
      toast.add({
        type: 'success',
        title: 'Đã di chuyển bộ thẻ',
        description: `Bộ thẻ "${result.data.title}" đã được chuyển sang thư mục mới.`,
      })
      onMoved?.(selectedFolderId)
      onClose()
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>Di chuyển bộ thẻ Flashcard</DialogTitle>
        <DialogDescription>Chọn thư mục đích cho bộ thẻ &ldquo;{target.title}&rdquo;.</DialogDescription>
      </DialogHeader>

      {!hasAlternative ? (
        <Alert>
          <AlertCircleIcon />
          <AlertDescription>
            Chưa có thư mục khác để chuyển bộ thẻ. Hãy tạo thêm thư mục trước.
          </AlertDescription>
        </Alert>
      ) : null}

      <FieldGroup>
        <Field data-invalid={Boolean(errorMessage)}>
          <FieldLabel htmlFor={selectId}>Thư mục đích</FieldLabel>
          <Select
            items={selectItems}
            value={selectedFolderId}
            onValueChange={(value) => {
              setSelectedFolderId(value)
              if (errorMessage) setErrorMessage(null)
            }}
            disabled={isPending}
          >
            <SelectTrigger id={selectId} className="w-full" aria-invalid={Boolean(errorMessage)}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                {selectItems.map((item) => (
                  <SelectItem key={item.value} value={item.value} disabled={item.disabled}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <FieldDescription>
            Mỗi bộ thẻ chỉ thuộc về một thư mục duy nhất; lịch ôn SRS được giữ nguyên.
          </FieldDescription>
          {errorMessage ? <FieldError>{errorMessage}</FieldError> : null}
        </Field>
      </FieldGroup>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
          Hủy
        </Button>
        <Button type="submit" disabled={isPending || !hasAlternative || isUnchanged}>
          {isPending ? <Spinner data-icon="inline-start" /> : null}
          Di chuyển
        </Button>
      </DialogFooter>
    </form>
  )
}

export function MoveFlashcardDeckDialog({
  open,
  onOpenChange,
  tree,
  target,
  onMoved,
}: MoveFlashcardDeckDialogProps) {
  const bodyKey = target ? `${target.id}-${open ? 'open' : 'closed'}` : 'empty'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {open && target ? (
          <MoveFlashcardDeckBody
            key={bodyKey}
            tree={tree}
            target={target}
            onClose={() => onOpenChange(false)}
            onMoved={onMoved}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
