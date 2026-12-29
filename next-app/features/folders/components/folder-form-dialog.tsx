'use client'

import * as React from 'react'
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
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { toast } from '@/components/ui/toast'
import { createFolderAction, renameFolderAction } from '../actions'
import { FOLDER_NAME_MAX_LENGTH, type FolderMutationData } from '../schemas'

export interface FolderFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: 'create' | 'rename'
  parentFolder?: { id: string; name: string } | null
  folder?: { id: string; name: string } | null
  onSuccess?: (folder: FolderMutationData) => void
}

interface FolderFormBodyProps {
  mode: 'create' | 'rename'
  parentFolder?: { id: string; name: string } | null
  folder?: { id: string; name: string } | null
  onClose: () => void
  onSuccess?: (folder: FolderMutationData) => void
}

function FolderFormBody({ mode, parentFolder, folder, onClose, onSuccess }: FolderFormBodyProps) {
  const [name, setName] = React.useState(mode === 'rename' ? (folder?.name ?? '') : '')
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [isPending, startTransition] = React.useTransition()
  const inputId = React.useId()

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (trimmed.length === 0) {
      setErrorMessage('Tên thư mục không được để trống.')
      return
    }
    if (trimmed.length > FOLDER_NAME_MAX_LENGTH) {
      setErrorMessage(`Tên thư mục tối đa ${FOLDER_NAME_MAX_LENGTH} ký tự.`)
      return
    }

    setErrorMessage(null)

    startTransition(async () => {
      if (mode === 'create') {
        const result = await createFolderAction({
          name: trimmed,
          parentId: parentFolder?.id ?? null,
        })
        if (!result.ok) {
          setErrorMessage(result.error)
          return
        }
        toast.add({
          type: 'success',
          title: 'Đã tạo thư mục',
          description: parentFolder
            ? `Đã thêm "${result.data.name}" vào "${parentFolder.name}".`
            : `Đã tạo thư mục gốc "${result.data.name}".`,
        })
        onSuccess?.(result.data)
        onClose()
        return
      }

      if (!folder) {
        return
      }

      const result = await renameFolderAction({
        id: folder.id,
        name: trimmed,
      })
      if (!result.ok) {
        setErrorMessage(result.error)
        return
      }
      toast.add({
        type: 'success',
        title: 'Đã đổi tên thư mục',
        description: `Thư mục đã được đổi thành "${result.data.name}".`,
      })
      onSuccess?.(result.data)
      onClose()
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle>
          {mode === 'create'
            ? parentFolder
              ? 'Tạo thư mục con'
              : 'Tạo thư mục mới'
            : 'Đổi tên thư mục'}
        </DialogTitle>
        <DialogDescription>
          {mode === 'create'
            ? parentFolder
              ? `Thư mục mới sẽ được đặt bên trong "${parentFolder.name}".`
              : 'Thư mục mới sẽ xuất hiện ở cấp cao nhất trên thanh điều hướng.'
            : `Nhập tên mới cho thư mục "${folder?.name ?? ''}".`}
        </DialogDescription>
      </DialogHeader>

      <FieldGroup>
        <Field data-invalid={Boolean(errorMessage)}>
          <FieldLabel htmlFor={inputId}>Tên thư mục</FieldLabel>
          <Input
            id={inputId}
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              if (errorMessage) setErrorMessage(null)
            }}
            placeholder="Ví dụ: Tiếng Nhật, N4, Kanji..."
            maxLength={FOLDER_NAME_MAX_LENGTH}
            autoFocus
            disabled={isPending}
            aria-invalid={Boolean(errorMessage)}
          />
          <FieldDescription>
            Tối đa {FOLDER_NAME_MAX_LENGTH} ký tự. Không trùng tên với thư mục cùng cấp.
          </FieldDescription>
          {errorMessage ? <FieldError>{errorMessage}</FieldError> : null}
        </Field>
      </FieldGroup>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
          Hủy
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? <Spinner data-icon="inline-start" /> : null}
          {mode === 'create' ? 'Tạo thư mục' : 'Lưu tên mới'}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function FolderFormDialog({
  open,
  onOpenChange,
  mode,
  parentFolder = null,
  folder = null,
  onSuccess,
}: FolderFormDialogProps) {
  const formKey = `${mode}-${folder?.id ?? parentFolder?.id ?? 'root'}-${open ? 'open' : 'closed'}`

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {open ? (
          <FolderFormBody
            key={formKey}
            mode={mode}
            parentFolder={parentFolder}
            folder={folder}
            onClose={() => onOpenChange(false)}
            onSuccess={onSuccess}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
