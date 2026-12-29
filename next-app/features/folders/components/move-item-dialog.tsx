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
import { moveFolderAction, moveQuizSetAction } from '../actions'
import type { FolderTreeNode } from '../schemas'
import { flattenFolderOptions } from '../tree'

const ROOT_TARGET_VALUE = '__ROOT__'

export type MoveItemTarget =
  | {
      kind: 'folder'
      id: string
      name: string
      currentParentId: string | null
    }
  | {
      kind: 'quiz-set'
      id: string
      title: string
      currentFolderId: string
    }

export interface MoveItemDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tree: FolderTreeNode[]
  target: MoveItemTarget | null
  onSuccess?: (destinationFolderId: string | null) => void
}

interface MoveItemBodyProps {
  tree: FolderTreeNode[]
  target: MoveItemTarget
  onClose: () => void
  onSuccess?: (destinationFolderId: string | null) => void
}

function MoveItemBody({ tree, target, onClose, onSuccess }: MoveItemBodyProps) {
  const initialValue =
    target.kind === 'folder'
      ? (target.currentParentId ?? ROOT_TARGET_VALUE)
      : target.currentFolderId

  const [selectedValue, setSelectedValue] = React.useState<string | null>(initialValue)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [isPending, startTransition] = React.useTransition()
  const selectId = React.useId()

  const folderOptions = React.useMemo(
    () =>
      flattenFolderOptions(tree, target.kind === 'folder' ? { excludeSubtreeOfId: target.id } : {}),
    [tree, target],
  )

  const selectItems = React.useMemo(() => {
    const items: Array<{ label: string; value: string; disabled: boolean }> = []
    if (target.kind === 'folder') {
      items.push({
        label: 'Thư mục gốc (Cấp cao nhất)',
        value: ROOT_TARGET_VALUE,
        disabled: false,
      })
    }
    for (const option of folderOptions) {
      items.push({
        label: option.disabled ? `${option.pathLabel} (không hợp lệ)` : option.pathLabel,
        value: option.id,
        disabled: option.disabled,
      })
    }
    return items
  }, [folderOptions, target.kind])

  const isUnchanged = selectedValue === initialValue
  const hasValidAlternative = selectItems.some(
    (item) => !item.disabled && item.value !== initialValue,
  )

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedValue) {
      setErrorMessage('Vui lòng chọn thư mục đích.')
      return
    }
    if (isUnchanged) {
      onClose()
      return
    }

    setErrorMessage(null)

    startTransition(async () => {
      if (target.kind === 'folder') {
        const targetParentId = selectedValue === ROOT_TARGET_VALUE ? null : selectedValue
        const result = await moveFolderAction({
          id: target.id,
          targetParentId,
        })
        if (!result.ok) {
          setErrorMessage(result.error)
          return
        }
        toast.add({
          type: 'success',
          title: 'Đã di chuyển thư mục',
          description: `Thư mục "${target.name}" đã được chuyển sang vị trí mới.`,
        })
        onSuccess?.(targetParentId)
        onClose()
        return
      }

      const result = await moveQuizSetAction({
        id: target.id,
        targetFolderId: selectedValue,
      })
      if (!result.ok) {
        setErrorMessage(result.error)
        return
      }
      toast.add({
        type: 'success',
        title: 'Đã di chuyển bộ đề',
        description: `Bộ đề "${target.title}" đã được chuyển sang thư mục mới.`,
      })
      onSuccess?.(selectedValue)
      onClose()
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle>
          {target.kind === 'folder' ? 'Di chuyển thư mục' : 'Di chuyển bộ đề'}
        </DialogTitle>
        <DialogDescription>
          {target.kind === 'folder'
            ? `Chọn thư mục cha mới cho "${target.name}".`
            : `Chọn thư mục đích cho bộ đề "${target.title}".`}
        </DialogDescription>
      </DialogHeader>

      {!hasValidAlternative ? (
        <Alert>
          <AlertCircleIcon />
          <AlertDescription>
            {target.kind === 'folder'
              ? 'Chưa có thư mục hợp lệ khác để di chuyển nhánh này tới.'
              : 'Chưa có thư mục khác để chuyển bộ đề. Hãy tạo thêm thư mục trước.'}
          </AlertDescription>
        </Alert>
      ) : null}

      <FieldGroup>
        <Field data-invalid={Boolean(errorMessage)}>
          <FieldLabel htmlFor={selectId}>
            {target.kind === 'folder' ? 'Thư mục cha mới' : 'Thư mục đích'}
          </FieldLabel>
          <Select
            items={selectItems}
            value={selectedValue}
            onValueChange={(value) => {
              setSelectedValue(value)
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
            {target.kind === 'folder'
              ? 'Không thể di chuyển thư mục vào chính nó hoặc thư mục con của nó.'
              : 'Mỗi bộ đề chỉ thuộc về một thư mục duy nhất.'}
          </FieldDescription>
          {errorMessage ? <FieldError>{errorMessage}</FieldError> : null}
        </Field>
      </FieldGroup>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
          Hủy
        </Button>
        <Button type="submit" disabled={isPending || !hasValidAlternative || isUnchanged}>
          {isPending ? <Spinner data-icon="inline-start" /> : null}
          Di chuyển
        </Button>
      </DialogFooter>
    </form>
  )
}

export function MoveItemDialog({
  open,
  onOpenChange,
  tree,
  target,
  onSuccess,
}: MoveItemDialogProps) {
  const bodyKey = target ? `${target.kind}-${target.id}-${open ? 'open' : 'closed'}` : 'empty'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {open && target ? (
          <MoveItemBody
            key={bodyKey}
            tree={tree}
            target={target}
            onClose={() => onOpenChange(false)}
            onSuccess={onSuccess}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
