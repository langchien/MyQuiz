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
import { TAG_NAME_MAX_LENGTH, sanitizeTagName, validateTagName } from '@/lib/tag-utils'
import { createTagAction, renameTagAction } from '../actions'
import type { TagSummary } from '../schemas'

export interface TagFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: 'create' | 'rename'
  tag?: { id: string; name: string } | null
  onSuccess?: (tag: TagSummary) => void
}

interface TagFormBodyProps {
  mode: 'create' | 'rename'
  tag?: { id: string; name: string } | null
  onClose: () => void
  onSuccess?: (tag: TagSummary) => void
}

function TagFormBody({ mode, tag, onClose, onSuccess }: TagFormBodyProps) {
  const [name, setName] = React.useState(mode === 'rename' ? (tag?.name ?? '') : '')
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [isPending, startTransition] = React.useTransition()
  const inputId = React.useId()

  const previewName = sanitizeTagName(name)

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const checked = validateTagName(name)
    if (!checked.ok) {
      setErrorMessage(checked.error)
      return
    }

    setErrorMessage(null)

    startTransition(async () => {
      if (mode === 'create') {
        const result = await createTagAction({ name: checked.name })
        if (!result.ok) {
          setErrorMessage(result.error)
          return
        }
        toast.add({
          type: 'success',
          title: 'Đã tạo Tag mới',
          description: `Tag "#${result.data.name}" đã sẵn sàng để gắn vào bộ đề.`,
        })
        onSuccess?.(result.data)
        onClose()
        return
      }

      if (!tag) {
        return
      }

      const result = await renameTagAction({ id: tag.id, name: checked.name })
      if (!result.ok) {
        setErrorMessage(result.error)
        return
      }
      toast.add({
        type: 'success',
        title: 'Đã đổi tên Tag',
        description: `Tag đã được đổi thành "#${result.data.name}".`,
      })
      onSuccess?.(result.data)
      onClose()
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle>{mode === 'create' ? 'Tạo Tag mới' : 'Đổi tên Tag'}</DialogTitle>
        <DialogDescription>
          {mode === 'create'
            ? 'Gắn nhiều Tag lên bộ đề để phân loại chéo theo chủ đề, cấp độ hoặc mục tiêu ôn thi.'
            : `Nhập tên hiển thị mới cho Tag "#${tag?.name ?? ''}".`}
        </DialogDescription>
      </DialogHeader>

      <FieldGroup>
        <Field data-invalid={Boolean(errorMessage)}>
          <FieldLabel htmlFor={inputId}>Tên Tag</FieldLabel>
          <Input
            id={inputId}
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              if (errorMessage) setErrorMessage(null)
            }}
            placeholder="Ví dụ: kanji-n4, Ôn thi, C#, Mạng máy tính..."
            maxLength={TAG_NAME_MAX_LENGTH + 10}
            autoFocus
            disabled={isPending}
            aria-invalid={Boolean(errorMessage)}
          />
          <FieldDescription>
            {previewName.length > 0 ? (
              <span>
                Sẽ lưu dưới dạng <span className="text-foreground font-medium">#{previewName}</span>{' '}
                (tối đa {TAG_NAME_MAX_LENGTH} ký tự, không trùng khi bỏ qua hoa/thường).
              </span>
            ) : (
              <span>Không cần gõ dấu # ở đầu; tối đa {TAG_NAME_MAX_LENGTH} ký tự.</span>
            )}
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
          {mode === 'create' ? 'Tạo Tag' : 'Lưu tên mới'}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function TagFormDialog({
  open,
  onOpenChange,
  mode,
  tag = null,
  onSuccess,
}: TagFormDialogProps) {
  const formKey = `${mode}-${tag?.id ?? 'new'}-${open ? 'open' : 'closed'}`

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {open ? (
          <TagFormBody
            key={formKey}
            mode={mode}
            tag={tag}
            onClose={() => onOpenChange(false)}
            onSuccess={onSuccess}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
