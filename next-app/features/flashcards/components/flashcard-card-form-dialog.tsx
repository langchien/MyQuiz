'use client'

import * as React from 'react'
import { EyeIcon, PencilIcon } from 'lucide-react'
import { ImageUploadField } from '@/components/image-upload-field'
import { MarkdownContent } from '@/components/markdown-content'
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
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/components/ui/toast'
import { deleteTemporaryUpload, extractPastedImageFile, uploadManagedImage } from '@/lib/image-upload-client'
import { createFlashcardAction, updateFlashcardAction } from '../actions'
import {
  CARD_HINT_MAX_LENGTH,
  CARD_TEXT_MAX_LENGTH,
  type FlashcardItemData,
} from '../schemas'

export interface EditableFlashcardTarget {
  id: string
  front: string
  back: string
  hint: string | null
  frontImageUrl: string | null
  backImageUrl: string | null
}

export interface FlashcardCardFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  deckId: string
  mode: 'create' | 'edit'
  card?: EditableFlashcardTarget | null
  onSaved?: (saved: FlashcardItemData) => void
}

function FlashcardCardFormBody({
  deckId,
  mode,
  card,
  onClose,
  onSaved,
}: {
  deckId: string
  mode: 'create' | 'edit'
  card?: EditableFlashcardTarget | null
  onClose: () => void
  onSaved?: (saved: FlashcardItemData) => void
}) {
  const frontId = React.useId()
  const hintId = React.useId()
  const backId = React.useId()

  const [front, setFront] = React.useState(card?.front ?? '')
  const [hint, setHint] = React.useState(card?.hint ?? '')
  const [back, setBack] = React.useState(card?.back ?? '')
  const [frontImageUrl, setFrontImageUrl] = React.useState<string | null>(
    card?.frontImageUrl ?? null,
  )
  const [backImageUrl, setBackImageUrl] = React.useState<string | null>(card?.backImageUrl ?? null)
  const [showPreview, setShowPreview] = React.useState(false)
  const [uploadingCount, setUploadingCount] = React.useState(0)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [isPending, startTransition] = React.useTransition()

  const uploadedTempUrlsRef = React.useRef<Set<string>>(new Set())
  const savedSuccessfullyRef = React.useRef(false)

  React.useEffect(() => {
    const tempUrls = uploadedTempUrlsRef.current
    return () => {
      if (!savedSuccessfullyRef.current && tempUrls.size > 0) {
        for (const url of tempUrls) {
          void deleteTemporaryUpload(url, { keepalive: true })
        }
      }
    }
  }, [])

  const handleUploadingChange = React.useCallback((uploading: boolean) => {
    setUploadingCount((prev) => Math.max(0, prev + (uploading ? 1 : -1)))
  }, [])

  const handleTextareaImagePaste = (
    event: React.ClipboardEvent<HTMLTextAreaElement>,
    setter: (url: string) => void,
  ) => {
    const file = extractPastedImageFile(event.clipboardData, { ignoreIfPlainText: true })
    if (!file) return
    event.preventDefault()
    handleUploadingChange(true)
    void (async () => {
      try {
        const res = await uploadManagedImage(file)
        if (!res.ok) {
          toast.add({ type: 'error', title: 'Tải ảnh thất bại', description: res.error })
          return
        }
        uploadedTempUrlsRef.current.add(res.data.url)
        setter(res.data.url)
        toast.add({ type: 'success', title: 'Đã dán hình ảnh vào thẻ' })
      } finally {
        handleUploadingChange(false)
      }
    })()
  }

  const isBusy = isPending || uploadingCount > 0

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmedFront = front.trim()
    const trimmedBack = back.trim()
    if (trimmedFront.length === 0) {
      setErrorMessage('Nội dung mặt trước không được để trống.')
      return
    }
    if (trimmedBack.length === 0) {
      setErrorMessage('Nội dung mặt sau không được để trống.')
      return
    }

    setErrorMessage(null)
    startTransition(async () => {
      const normalizedHint = hint.trim().length > 0 ? hint.trim() : null
      const result =
        mode === 'edit' && card
          ? await updateFlashcardAction({
              cardId: card.id,
              front: trimmedFront,
              back: trimmedBack,
              hint: normalizedHint,
              frontImageUrl,
              backImageUrl,
            })
          : await createFlashcardAction({
              deckId,
              front: trimmedFront,
              back: trimmedBack,
              hint: normalizedHint,
              frontImageUrl,
              backImageUrl,
            })

      if (!result.ok) {
        setErrorMessage(result.error)
        return
      }

      savedSuccessfullyRef.current = true
      // Clean up any temp uploaded image that was later swapped/removed before save
      const keptUrls = new Set([frontImageUrl, backImageUrl].filter(Boolean))
      for (const tempUrl of uploadedTempUrlsRef.current) {
        if (!keptUrls.has(tempUrl)) {
          void deleteTemporaryUpload(tempUrl)
        }
      }

      toast.add({
        type: 'success',
        title: mode === 'edit' ? 'Đã lưu thay đổi thẻ' : 'Đã thêm thẻ Flashcard mới',
      })
      onSaved?.(result.data)
      onClose()
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex max-h-[82vh] flex-col gap-4">
      <DialogHeader>
        <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
          <DialogTitle>
            {mode === 'edit' ? 'Chỉnh sửa thẻ Flashcard' : 'Thêm thẻ Flashcard mới'}
          </DialogTitle>
          <Button
            type="button"
            variant={showPreview ? 'secondary' : 'outline'}
            size="xs"
            onClick={() => setShowPreview((prev) => !prev)}
          >
            {showPreview ? (
              <PencilIcon data-icon="inline-start" aria-hidden="true" />
            ) : (
              <EyeIcon data-icon="inline-start" aria-hidden="true" />
            )}
            {showPreview ? 'Quay lại nhập liệu' : 'Xem trước Markdown'}
          </Button>
        </div>
        <DialogDescription>
          {mode === 'edit'
            ? 'Giữ nguyên mã định danh thẻ và lịch ôn SRS hiện tại.'
            : 'Hỗ trợ Markdown, văn bản tiếng Nhật và hình ảnh minh họa (có thể dán ảnh Ctrl+V).'}
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-1 flex-col gap-5 overflow-y-auto pr-1">
        {showPreview ? (
          <div className="flex flex-col gap-4">
            <div className="border-border bg-card flex flex-col gap-2 rounded-2xl border p-4">
              <span className="text-muted-foreground text-xs font-medium uppercase">Mặt trước</span>
              <MarkdownContent content={front.trim() || '*Trống*'} />
            </div>
            {hint.trim().length > 0 ? (
              <div className="border-warning/40 bg-warning/10 flex flex-col gap-1.5 rounded-2xl border p-3.5">
                <span className="text-warning text-xs font-medium uppercase">Gợi ý</span>
                <MarkdownContent content={hint.trim()} compact />
              </div>
            ) : null}
            <div className="border-border bg-muted/30 flex flex-col gap-2 rounded-2xl border p-4">
              <span className="text-muted-foreground text-xs font-medium uppercase">Mặt sau</span>
              <MarkdownContent content={back.trim() || '*Trống*'} />
            </div>
          </div>
        ) : (
          <FieldGroup>
            <Field data-invalid={Boolean(errorMessage && front.trim().length === 0)}>
              <FieldLabel htmlFor={frontId}>Mặt trước (Câu hỏi / Từ vựng / Kanji)</FieldLabel>
              <Textarea
                id={frontId}
                value={front}
                onChange={(event) => {
                  setFront(event.target.value)
                  if (errorMessage) setErrorMessage(null)
                }}
                onPaste={(event) => handleTextareaImagePaste(event, setFrontImageUrl)}
                maxLength={CARD_TEXT_MAX_LENGTH}
                rows={3}
                placeholder="Ví dụ: **出発** — Đọc và nêu nghĩa tiếng Việt?"
                disabled={isPending}
              />
            </Field>

            <ImageUploadField
              label="Hình ảnh mặt trước (tùy chọn)"
              imageAlt="Hình ảnh minh họa mặt trước thẻ"
              saveHintText="Bấm Lưu để gắn vào thẻ Flashcard."
              value={frontImageUrl}
              disabled={isPending}
              onChange={setFrontImageUrl}
              onUploadedNewUrl={(url) => uploadedTempUrlsRef.current.add(url)}
              onUploadingChange={handleUploadingChange}
            />

            <Field>
              <FieldLabel htmlFor={hintId}>Gợi ý trước khi lật (tùy chọn)</FieldLabel>
              <Textarea
                id={hintId}
                value={hint}
                onChange={(event) => setHint(event.target.value)}
                maxLength={CARD_HINT_MAX_LENGTH}
                rows={2}
                placeholder="Gợi ý ngắn không làm lộ đáp án (ví dụ: âm Hán-Việt, từ khóa...)"
                disabled={isPending}
              />
              <FieldDescription>
                Nút Gợi ý chỉ hiển thị khi thẻ có nội dung gợi ý.
              </FieldDescription>
            </Field>

            <Field data-invalid={Boolean(errorMessage && back.trim().length === 0)}>
              <FieldLabel htmlFor={backId}>Mặt sau (Đáp án / Nghĩa / Giải thích)</FieldLabel>
              <Textarea
                id={backId}
                value={back}
                onChange={(event) => {
                  setBack(event.target.value)
                  if (errorMessage) setErrorMessage(null)
                }}
                onPaste={(event) => handleTextareaImagePaste(event, setBackImageUrl)}
                maxLength={CARD_TEXT_MAX_LENGTH}
                rows={4}
                placeholder="Ví dụ: **しゅっぱつ** — Khởi hành, xuất phát..."
                disabled={isPending}
              />
            </Field>

            <ImageUploadField
              label="Hình ảnh mặt sau (tùy chọn)"
              imageAlt="Hình ảnh minh họa mặt sau thẻ"
              saveHintText="Bấm Lưu để gắn vào thẻ Flashcard."
              value={backImageUrl}
              disabled={isPending}
              onChange={setBackImageUrl}
              onUploadedNewUrl={(url) => uploadedTempUrlsRef.current.add(url)}
              onUploadingChange={handleUploadingChange}
            />
          </FieldGroup>
        )}

        {errorMessage ? <FieldError>{errorMessage}</FieldError> : null}
      </div>

      <DialogFooter className="border-t pt-3">
        <Button type="button" variant="outline" onClick={onClose} disabled={isBusy}>
          Hủy
        </Button>
        <Button type="submit" disabled={isBusy}>
          {isPending ? <Spinner data-icon="inline-start" /> : null}
          {mode === 'edit' ? 'Lưu thay đổi' : 'Thêm thẻ'}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function FlashcardCardFormDialog({
  open,
  onOpenChange,
  deckId,
  mode,
  card,
  onSaved,
}: FlashcardCardFormDialogProps) {
  const bodyKey = `${mode}-${card?.id ?? 'new'}-${open ? 'open' : 'closed'}`

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        {open ? (
          <FlashcardCardFormBody
            key={bodyKey}
            deckId={deckId}
            mode={mode}
            card={card}
            onClose={() => onOpenChange(false)}
            onSaved={onSaved}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
