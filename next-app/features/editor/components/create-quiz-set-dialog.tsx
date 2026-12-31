'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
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
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/components/ui/toast'
import { expandFolderInStorage } from '@/features/folders/use-expanded-folders'
import { TagPickerField, type SidebarTagItem } from '@/features/tags/public-client'
import { createQuizSetAction } from '../actions'
import {
  QUIZ_DESCRIPTION_MAX_LENGTH,
  QUIZ_TITLE_MAX_LENGTH,
  type CreateQuizSetData,
} from '../schemas'

export interface CreateQuizSetDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  folderId: string
  folderName: string
  availableTags?: readonly SidebarTagItem[]
  onCreated?: (created: CreateQuizSetData) => void
}

interface CreateQuizSetFormBodyProps {
  folderId: string
  folderName: string
  availableTags: readonly SidebarTagItem[]
  onDirtyChange: (dirty: boolean) => void
  onPendingChange: (pending: boolean) => void
  onRequestClose: () => void
  onCreatedSuccess: (created: CreateQuizSetData) => void
}

function CreateQuizSetFormBody({
  folderId,
  folderName,
  availableTags,
  onDirtyChange,
  onPendingChange,
  onRequestClose,
  onCreatedSuccess,
}: CreateQuizSetFormBodyProps) {
  const titleId = React.useId()
  const descriptionId = React.useId()

  const [title, setTitle] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [selectedTagIds, setSelectedTagIds] = React.useState<string[]>([])
  const [pendingNewTagNames, setPendingNewTagNames] = React.useState<string[]>([])
  const [titleError, setTitleError] = React.useState<string | null>(null)
  const [descriptionError, setDescriptionError] = React.useState<string | null>(null)
  const [isPending, startTransition] = React.useTransition()

  const validTagIds = React.useMemo(
    () => new Set(availableTags.map((tag) => tag.id)),
    [availableTags],
  )

  const effectiveSelectedTagIds = React.useMemo(
    () => selectedTagIds.filter((id) => validTagIds.has(id)),
    [selectedTagIds, validTagIds],
  )

  React.useEffect(() => {
    return () => {
      onDirtyChange(false)
      onPendingChange(false)
    }
  }, [onDirtyChange, onPendingChange])

  const computeDirty = (
    nextTitle: string,
    nextDescription: string,
    nextTagIds: readonly string[],
    nextNewTags: readonly string[],
  ) =>
    nextTitle.trim().length > 0 ||
    nextDescription.trim().length > 0 ||
    nextTagIds.length > 0 ||
    nextNewTags.length > 0

  const updateTitle = (nextTitle: string) => {
    setTitle(nextTitle)
    if (titleError) setTitleError(null)
    onDirtyChange(computeDirty(nextTitle, description, effectiveSelectedTagIds, pendingNewTagNames))
  }

  const updateDescription = (nextDescription: string) => {
    setDescription(nextDescription)
    if (descriptionError) setDescriptionError(null)
    onDirtyChange(computeDirty(title, nextDescription, effectiveSelectedTagIds, pendingNewTagNames))
  }

  const updateSelectedTagIds = (nextIds: string[]) => {
    setSelectedTagIds(nextIds)
    onDirtyChange(computeDirty(title, description, nextIds, pendingNewTagNames))
  }

  const updatePendingNewTagNames = (nextNames: string[]) => {
    setPendingNewTagNames(nextNames)
    onDirtyChange(computeDirty(title, description, effectiveSelectedTagIds, nextNames))
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const trimmedTitle = title.trim()
    const trimmedDescription = description.trim()

    let hasError = false
    if (trimmedTitle.length === 0) {
      setTitleError('Tiêu đề bộ đề không được để trống.')
      hasError = true
    } else if (trimmedTitle.length > QUIZ_TITLE_MAX_LENGTH) {
      setTitleError(`Tiêu đề bộ đề tối đa ${QUIZ_TITLE_MAX_LENGTH} ký tự.`)
      hasError = true
    } else {
      setTitleError(null)
    }

    if (trimmedDescription.length > QUIZ_DESCRIPTION_MAX_LENGTH) {
      setDescriptionError(`Mô tả bộ đề tối đa ${QUIZ_DESCRIPTION_MAX_LENGTH} ký tự.`)
      hasError = true
    } else {
      setDescriptionError(null)
    }

    if (hasError) {
      return
    }

    onPendingChange(true)

    startTransition(async () => {
      try {
        const result = await createQuizSetAction({
          folderId,
          title: trimmedTitle,
          description: trimmedDescription.length > 0 ? trimmedDescription : null,
          tagIds: effectiveSelectedTagIds,
          newTagNames: pendingNewTagNames,
        })

        if (!result.ok) {
          setTitleError(result.error)
          toast.add({
            type: 'error',
            title: 'Không thể tạo bộ đề mới',
            description: result.error,
          })
          return
        }

        onDirtyChange(false)
        onPendingChange(false)
        toast.add({
          type: 'success',
          title: 'Đã tạo bộ đề mới',
          description: `Bộ đề "${result.data.title}" đã sẵn sàng để thêm câu hỏi.`,
        })
        onCreatedSuccess(result.data)
      } catch {
        const fallbackMessage =
          'Không thể kết nối máy chủ để tạo bộ đề. Vui lòng kiểm tra kết nối và thử lại.'
        setTitleError(fallbackMessage)
        toast.add({
          type: 'error',
          title: 'Không thể tạo bộ đề mới',
          description: fallbackMessage,
        })
      } finally {
        onPendingChange(false)
      }
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle>Tạo bộ đề mới</DialogTitle>
        <DialogDescription>
          Bộ đề trống sẽ được tạo trong thư mục &ldquo;{folderName}&rdquo; và mở ngay trình soạn
          thảo câu hỏi.
        </DialogDescription>
      </DialogHeader>

      <FieldGroup>
        <Field data-invalid={Boolean(titleError)} data-disabled={isPending}>
          <FieldLabel htmlFor={titleId}>Tiêu đề bộ đề</FieldLabel>
          <Input
            id={titleId}
            value={title}
            onChange={(event) => updateTitle(event.target.value)}
            placeholder="Ví dụ: Ôn tập Kanji N3 — Bài 1"
            maxLength={QUIZ_TITLE_MAX_LENGTH}
            autoFocus
            disabled={isPending}
            aria-invalid={Boolean(titleError)}
          />
          {titleError ? <FieldError>{titleError}</FieldError> : null}
        </Field>

        <Field data-invalid={Boolean(descriptionError)} data-disabled={isPending}>
          <FieldLabel htmlFor={descriptionId}>Mô tả (tùy chọn)</FieldLabel>
          <Textarea
            id={descriptionId}
            value={description}
            onChange={(event) => updateDescription(event.target.value)}
            placeholder="Ghi chú ngắn về chủ đề hoặc phạm vi ôn tập..."
            maxLength={QUIZ_DESCRIPTION_MAX_LENGTH}
            disabled={isPending}
            aria-invalid={Boolean(descriptionError)}
            className="min-h-20"
          />
          <FieldDescription>Tối đa {QUIZ_DESCRIPTION_MAX_LENGTH} ký tự.</FieldDescription>
          {descriptionError ? <FieldError>{descriptionError}</FieldError> : null}
        </Field>

        <Field data-disabled={isPending}>
          <FieldTitle>Thẻ phân loại (Tag — tùy chọn)</FieldTitle>
          <TagPickerField
            availableTags={availableTags}
            selectedTagIds={effectiveSelectedTagIds}
            pendingNewTagNames={pendingNewTagNames}
            onSelectedTagIdsChange={updateSelectedTagIds}
            onPendingNewTagNamesChange={updatePendingNewTagNames}
            disabled={isPending}
          />
          <FieldDescription>
            Bạn có thể chọn Tag có sẵn hoặc tạo nhanh Tag mới ngay tại đây.
          </FieldDescription>
        </Field>
      </FieldGroup>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onRequestClose} disabled={isPending}>
          Hủy
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? <Spinner data-icon="inline-start" /> : null}
          Tạo và soạn câu hỏi
        </Button>
      </DialogFooter>
    </form>
  )
}

export function CreateQuizSetDialog({
  open,
  onOpenChange,
  folderId,
  folderName,
  availableTags = [],
  onCreated,
}: CreateQuizSetDialogProps) {
  const router = useRouter()
  const [confirmDiscardOpen, setConfirmDiscardOpen] = React.useState(false)
  const isDirtyRef = React.useRef(false)
  const isPendingRef = React.useRef(false)

  const handleDirtyChange = React.useCallback((dirty: boolean) => {
    isDirtyRef.current = dirty
  }, [])

  const handlePendingChange = React.useCallback((pending: boolean) => {
    isPendingRef.current = pending
  }, [])

  const handleDialogOpenChange = (nextOpen: boolean, eventDetails?: { cancel?: () => void }) => {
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

  const handleCreatedSuccess = React.useCallback(
    (created: CreateQuizSetData) => {
      isDirtyRef.current = false
      setConfirmDiscardOpen(false)
      expandFolderInStorage(folderId)
      onCreated?.(created)
      onOpenChange(false)
      router.push(`/sets/${created.id}/edit`)
      router.refresh()
    },
    [folderId, onCreated, onOpenChange, router],
  )

  return (
    <>
      <Dialog open={open} onOpenChange={handleDialogOpenChange}>
        <DialogContent>
          {open ? (
            <CreateQuizSetFormBody
              key={`create-quiz-set-${folderId}`}
              folderId={folderId}
              folderName={folderName}
              availableTags={availableTags}
              onDirtyChange={handleDirtyChange}
              onPendingChange={handlePendingChange}
              onRequestClose={handleRequestClose}
              onCreatedSuccess={handleCreatedSuccess}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDiscardOpen} onOpenChange={setConfirmDiscardOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hủy các thay đổi chưa lưu?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn đã nhập thông tin cho bộ đề mới. Nếu đóng ngay bây giờ, nội dung vừa nhập sẽ bị
              mất.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Tiếp tục nhập</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleConfirmDiscard}>
              Bỏ thay đổi
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
