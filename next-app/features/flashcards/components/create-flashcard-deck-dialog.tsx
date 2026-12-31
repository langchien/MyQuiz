'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldError, FieldGroup, FieldLabel, FieldTitle } from '@/components/ui/field'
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
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/components/ui/toast'
import type { FolderTreeNode } from '@/features/folders/schemas'
import { flattenFolderOptions } from '@/features/folders/tree'
import { expandFolderInStorage } from '@/features/folders/use-expanded-folders'
import { TagPickerField, type SidebarTagItem } from '@/features/tags/public-client'
import { createFlashcardDeckAction } from '../actions'
import {
  DECK_DESCRIPTION_MAX_LENGTH,
  DECK_TITLE_MAX_LENGTH,
  type FlashcardDeckMutationData,
} from '../schemas'

export interface CreateFlashcardDeckDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tree: FolderTreeNode[]
  availableTags?: readonly SidebarTagItem[]
  defaultFolderId?: string | null
  onCreated?: (deck: FlashcardDeckMutationData) => void
}

function CreateFlashcardDeckBody({
  tree,
  availableTags = [],
  defaultFolderId,
  onClose,
  onCreated,
}: {
  tree: FolderTreeNode[]
  availableTags?: readonly SidebarTagItem[]
  defaultFolderId?: string | null
  onClose: () => void
  onCreated?: (deck: FlashcardDeckMutationData) => void
}) {
  const router = useRouter()
  const titleId = React.useId()
  const descId = React.useId()
  const folderSelectId = React.useId()

  const folderOptions = React.useMemo(
    () =>
      flattenFolderOptions(tree)
        .filter((opt) => !opt.disabled)
        .map((opt) => ({ label: opt.pathLabel, value: opt.id })),
    [tree],
  )

  const initialFolder =
    (defaultFolderId && folderOptions.some((f) => f.value === defaultFolderId)
      ? defaultFolderId
      : folderOptions[0]?.value) ?? null

  const [folderId, setFolderId] = React.useState<string | null>(initialFolder)
  const [title, setTitle] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [selectedTagIds, setSelectedTagIds] = React.useState<string[]>([])
  const [pendingNewTagNames, setPendingNewTagNames] = React.useState<string[]>([])
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [isPending, startTransition] = React.useTransition()

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmedTitle = title.trim()
    if (!folderId) {
      setErrorMessage('Vui lòng tạo ít nhất 1 thư mục trước khi tạo bộ thẻ.')
      return
    }
    if (trimmedTitle.length === 0) {
      setErrorMessage('Tên bộ thẻ không được để trống.')
      return
    }

    setErrorMessage(null)
    startTransition(async () => {
      const result = await createFlashcardDeckAction({
        folderId,
        title: trimmedTitle,
        description: description.trim().length > 0 ? description.trim() : null,
        tagIds: selectedTagIds,
        newTagNames: pendingNewTagNames,
      })

      if (!result.ok) {
        setErrorMessage(result.error)
        return
      }

      expandFolderInStorage(result.data.folderId)
      toast.add({
        type: 'success',
        title: 'Đã tạo bộ thẻ Flashcard',
        description: `Bộ thẻ "${result.data.title}" đã sẵn sàng để thêm thẻ.`,
      })
      onClose()
      if (onCreated) {
        onCreated(result.data)
      } else {
        router.push(`/flashcards/${result.data.id}/edit`)
        router.refresh()
      }
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>Tạo bộ thẻ Flashcard mới</DialogTitle>
        <DialogDescription>
          Đặt tên bộ thẻ và chọn thư mục lưu trữ (dùng chung cây thư mục và Tag của kho học tập).
        </DialogDescription>
      </DialogHeader>

      <FieldGroup>
        <Field
          data-invalid={(Boolean(errorMessage && title.trim().length === 0)) || undefined}
          data-disabled={isPending || undefined}
        >
          <FieldLabel htmlFor={titleId}>Tên bộ thẻ</FieldLabel>
          <Input
            id={titleId}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value)
              if (errorMessage) setErrorMessage(null)
            }}
            maxLength={DECK_TITLE_MAX_LENGTH}
            placeholder="Ví dụ: Kanji N4 — Bộ thủ thông dụng"
            autoFocus
            disabled={isPending}
          />
        </Field>

        <Field
          data-invalid={folderOptions.length === 0 || undefined}
          data-disabled={(isPending || folderOptions.length === 0) || undefined}
        >
          <FieldLabel htmlFor={folderSelectId}>Thư mục lưu trữ</FieldLabel>
          <Select
            items={folderOptions}
            value={folderId}
            onValueChange={(value) => {
              setFolderId(value)
              if (errorMessage) setErrorMessage(null)
            }}
            disabled={isPending || folderOptions.length === 0}
          >
            <SelectTrigger id={folderSelectId} className="w-full">
              <SelectValue placeholder="Chọn thư mục..." />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                {folderOptions.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {folderOptions.length === 0 ? (
            <FieldError>
              Bạn cần tạo ít nhất một thư mục trước khi tạo bộ thẻ Flashcard.
            </FieldError>
          ) : null}
        </Field>

        <Field data-disabled={isPending || undefined}>
          <FieldLabel htmlFor={descId}>Mô tả ngắn (tùy chọn)</FieldLabel>
          <Textarea
            id={descId}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={DECK_DESCRIPTION_MAX_LENGTH}
            rows={2}
            placeholder="Phạm vi từ vựng, chủ đề hoặc mục tiêu ghi nhớ..."
            disabled={isPending}
          />
        </Field>

        <Field data-disabled={isPending || undefined}>
          <FieldTitle>Thẻ phân loại (Tag)</FieldTitle>
          <TagPickerField
            availableTags={availableTags}
            selectedTagIds={selectedTagIds}
            pendingNewTagNames={pendingNewTagNames}
            onSelectedTagIdsChange={setSelectedTagIds}
            onPendingNewTagNamesChange={setPendingNewTagNames}
            disabled={isPending}
          />
        </Field>
      </FieldGroup>

      {errorMessage ? <FieldError>{errorMessage}</FieldError> : null}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
          Hủy
        </Button>
        <Button
          type="submit"
          disabled={isPending || folderOptions.length === 0 || title.trim().length === 0}
        >
          {isPending ? <Spinner data-icon="inline-start" /> : null}
          Tạo bộ thẻ
        </Button>
      </DialogFooter>
    </form>
  )
}

export function CreateFlashcardDeckDialog({
  open,
  onOpenChange,
  tree,
  availableTags,
  defaultFolderId,
  onCreated,
}: CreateFlashcardDeckDialogProps) {
  const bodyKey = `${defaultFolderId ?? 'none'}-${open ? 'open' : 'closed'}`

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {open ? (
          <CreateFlashcardDeckBody
            key={bodyKey}
            tree={tree}
            availableTags={availableTags}
            defaultFolderId={defaultFolderId}
            onClose={() => onOpenChange(false)}
            onCreated={onCreated}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
