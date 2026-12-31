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
import { createFolderAction } from '@/features/folders/actions'
import {
  FOLDER_NAME_MAX_LENGTH,
  type FolderMutationData,
  type FolderTreeNode,
} from '@/features/folders/schemas'
import { flattenFolderOptions } from '@/features/folders/tree'

const ROOT_PARENT_VALUE = '__ROOT__'

export interface QuickCreateFolderDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tree: FolderTreeNode[]
  defaultParentId?: string | null
  onCreated: (folder: FolderMutationData) => void
}

function QuickCreateFolderBody({
  tree,
  defaultParentId,
  onClose,
  onCreated,
}: {
  tree: FolderTreeNode[]
  defaultParentId?: string | null
  onClose: () => void
  onCreated: (folder: FolderMutationData) => void
}) {
  const [name, setName] = React.useState('')
  const [parentValue, setParentValue] = React.useState<string | null>(
    defaultParentId ?? ROOT_PARENT_VALUE,
  )
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [isPending, startTransition] = React.useTransition()
  const nameId = React.useId()
  const parentId = React.useId()

  const parentItems = React.useMemo(() => {
    const items = [{ label: 'Thư mục gốc (Cấp cao nhất)', value: ROOT_PARENT_VALUE }]
    for (const option of flattenFolderOptions(tree)) {
      items.push({ label: option.pathLabel, value: option.id })
    }
    return items
  }, [tree])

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
      const targetParentId = parentValue && parentValue !== ROOT_PARENT_VALUE ? parentValue : null
      const result = await createFolderAction({
        name: trimmed,
        parentId: targetParentId,
      })
      if (!result.ok) {
        setErrorMessage(result.error)
        return
      }
      toast.add({
        type: 'success',
        title: 'Đã tạo thư mục mới',
        description: `Thư mục "${result.data.name}" đã được chọn làm thư mục đích.`,
      })
      onCreated(result.data)
      onClose()
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle>Tạo nhanh thư mục đích</DialogTitle>
        <DialogDescription>
          Tạo thư mục mới ngay tại đây mà không làm mất nội dung JSON đang xem trước.
        </DialogDescription>
      </DialogHeader>

      <FieldGroup>
        <Field data-invalid={Boolean(errorMessage)} data-disabled={isPending}>
          <FieldLabel htmlFor={nameId}>Tên thư mục</FieldLabel>
          <Input
            id={nameId}
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              if (errorMessage) setErrorMessage(null)
            }}
            placeholder="Ví dụ: Tiếng Nhật, N4, Mạng máy tính..."
            maxLength={FOLDER_NAME_MAX_LENGTH}
            autoFocus
            disabled={isPending}
            aria-invalid={Boolean(errorMessage)}
          />
          <FieldDescription>Tối đa {FOLDER_NAME_MAX_LENGTH} ký tự.</FieldDescription>
          {errorMessage ? <FieldError>{errorMessage}</FieldError> : null}
        </Field>

        <Field data-disabled={isPending}>
          <FieldLabel htmlFor={parentId}>Đặt trong thư mục</FieldLabel>
          <Select
            items={parentItems}
            value={parentValue}
            onValueChange={(value) => setParentValue(value)}
            disabled={isPending}
          >
            <SelectTrigger id={parentId} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                {parentItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
      </FieldGroup>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
          Hủy
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? <Spinner data-icon="inline-start" /> : null}
          Tạo & Chọn thư mục này
        </Button>
      </DialogFooter>
    </form>
  )
}

export function QuickCreateFolderDialog({
  open,
  onOpenChange,
  tree,
  defaultParentId = null,
  onCreated,
}: QuickCreateFolderDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {open ? (
          <QuickCreateFolderBody
            key={`${defaultParentId ?? 'root'}-${open ? 'open' : 'closed'}`}
            tree={tree}
            defaultParentId={defaultParentId}
            onClose={() => onOpenChange(false)}
            onCreated={onCreated}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
