'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ImageIcon,
  LayersIcon,
  LightbulbIcon,
  SaveIcon,
  TriangleAlertIcon,
} from 'lucide-react'
import { MarkdownContent } from '@/components/markdown-content'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/components/ui/toast'
import type { FolderTreeNode } from '@/features/folders/schemas'
import { flattenFolderOptions } from '@/features/folders/tree'
import { expandFolderInStorage } from '@/features/folders/use-expanded-folders'
import { TagPickerField, type SidebarTagItem } from '@/features/tags/public-client'
import type { FlashcardImportValidationResult } from '@/lib/flashcard-json-schema'
import { normalizeTagNameForCompare } from '@/lib/tag-utils'
import { importFlashcardDeckAction } from '../actions'
import { DECK_DESCRIPTION_MAX_LENGTH, DECK_TITLE_MAX_LENGTH } from '../schemas'

export interface FlashcardImportPreviewStepProps {
  rawJson: string
  validation: FlashcardImportValidationResult
  sourceFileName: string | null
  tree: FolderTreeNode[]
  initialFolderId: string | null
  availableTags: readonly SidebarTagItem[]
  onBackToInput: () => void
}

export function FlashcardImportPreviewStep({
  rawJson,
  validation,
  sourceFileName,
  tree,
  initialFolderId,
  availableTags,
  onBackToInput,
}: FlashcardImportPreviewStepProps) {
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

  const defaultFolder =
    (initialFolderId && folderOptions.some((f) => f.value === initialFolderId)
      ? initialFolderId
      : folderOptions[0]?.value) ?? null

  const initialTagSplit = React.useMemo(() => {
    const tagByNorm = new Map(availableTags.map((t) => [t.normalizedName, t]))
    const matchedIds: string[] = []
    const unmatchedNames: string[] = []
    for (const name of validation.data?.tags ?? []) {
      const norm = normalizeTagNameForCompare(name)
      const found = tagByNorm.get(norm)
      if (found) matchedIds.push(found.id)
      else unmatchedNames.push(name)
    }
    return { matchedIds, unmatchedNames }
  }, [availableTags, validation.data?.tags])

  const [selectedFolderId, setSelectedFolderId] = React.useState<string | null>(defaultFolder)
  const [title, setTitle] = React.useState(validation.data?.title ?? '')
  const [description, setDescription] = React.useState(validation.data?.description ?? '')
  const [selectedTagIds, setSelectedTagIds] = React.useState<string[]>(initialTagSplit.matchedIds)
  const [pendingNewTagNames, setPendingNewTagNames] = React.useState<string[]>(
    initialTagSplit.unmatchedNames,
  )
  const [submitError, setSubmitError] = React.useState<string | null>(null)
  const [isPending, startTransition] = React.useTransition()

  const canSave =
    validation.valid && Boolean(selectedFolderId) && title.trim().length > 0 && !isPending

  const handleSave = () => {
    if (!canSave || !selectedFolderId) return
    setSubmitError(null)
    startTransition(async () => {
      const result = await importFlashcardDeckAction({
        folderId: selectedFolderId,
        rawJson,
        titleOverride: title.trim(),
        descriptionOverride: description.trim().length > 0 ? description.trim() : null,
        tagIds: selectedTagIds,
        newTagNames: pendingNewTagNames,
      })

      if (!result.ok) {
        setSubmitError(result.error)
        toast.add({
          type: 'error',
          title: 'Lưu bộ thẻ thất bại',
          description: result.error,
        })
        return
      }

      expandFolderInStorage(result.data.folderId)
      toast.add({
        type: 'success',
        title: 'Đã lưu bộ thẻ Flashcard thành công',
        description: `"${result.data.title}" (${result.data.cardCount} thẻ) đã được thêm vào "${result.data.folderName}".`,
      })
      router.push(`/flashcards/${result.data.deckId}`)
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onBackToInput}
            disabled={isPending}
          >
            <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
            Quay lại chỉnh JSON
          </Button>
          <Badge variant="secondary" className="gap-1">
            <LayersIcon className="size-3.5" aria-hidden="true" />
            Bộ thẻ Flashcard
          </Badge>
          {sourceFileName ? <Badge variant="outline">{sourceFileName}</Badge> : null}
        </div>

        <Button type="button" onClick={handleSave} disabled={!canSave}>
          {isPending ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <SaveIcon data-icon="inline-start" aria-hidden="true" />
          )}
          Lưu bộ thẻ vào thư mục
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Tổng số thẻ</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{validation.summary.totalCards}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Thẻ hợp lệ</CardDescription>
            <CardTitle className="text-success text-2xl tabular-nums">
              {validation.summary.validCards}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Lỗi bắt buộc</CardDescription>
            <CardTitle
              className={
                validation.summary.errorCount > 0
                  ? 'text-destructive text-2xl tabular-nums'
                  : 'text-2xl tabular-nums'
              }
            >
              {validation.summary.errorCount}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Cảnh báo tùy chọn</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {validation.summary.warningCount}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {validation.errors.length > 0 ? (
        <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
          <AlertCircleIcon />
          <AlertTitle>Không thể lưu — Phát hiện {validation.errors.length} lỗi bắt buộc</AlertTitle>
          <AlertDescription className="mt-1">
            <ul className="flex flex-col gap-1 text-sm">
              {validation.errors.map((issue, idx) => (
                <li key={`${issue.code}-${idx}`}>{issue.message}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}

      {validation.warnings.length > 0 ? (
        <Alert className="border-warning/40 bg-warning/10">
          <TriangleAlertIcon className="text-warning" />
          <AlertTitle>{validation.warnings.length} cảnh báo nhẹ (vẫn cho phép lưu)</AlertTitle>
          <AlertDescription className="mt-1">
            <ul className="flex flex-col gap-1 text-xs">
              {validation.warnings.map((issue, idx) => (
                <li key={`${issue.code}-${idx}`}>{issue.message}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}

      {submitError ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Lưu bộ thẻ thất bại</AlertTitle>
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      ) : null}

      {validation.valid && validation.data ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Thông tin lưu bộ thẻ Flashcard</CardTitle>
              <CardDescription>
                Chọn thư mục đích, Tag và tinh chỉnh tên/mô tả trước khi lưu vào phân khu Flashcard.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field data-invalid={title.trim().length === 0}>
                    <FieldLabel htmlFor={titleId}>Tên bộ thẻ</FieldLabel>
                    <Input
                      id={titleId}
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      maxLength={DECK_TITLE_MAX_LENGTH}
                      disabled={isPending}
                    />
                    {title.trim().length === 0 ? (
                      <FieldError>Tên bộ thẻ không được để trống.</FieldError>
                    ) : null}
                  </Field>

                  <Field>
                    <FieldLabel htmlFor={folderSelectId}>Thư mục đích</FieldLabel>
                    <Select
                      items={folderOptions}
                      value={selectedFolderId}
                      onValueChange={(value) => setSelectedFolderId(value)}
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
                  </Field>
                </div>

                <Field>
                  <FieldLabel htmlFor={descId}>Mô tả ngắn (tùy chọn)</FieldLabel>
                  <Textarea
                    id={descId}
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    maxLength={DECK_DESCRIPTION_MAX_LENGTH}
                    rows={2}
                    disabled={isPending}
                  />
                </Field>

                <Field>
                  <FieldLabel>Thẻ phân loại (Tag)</FieldLabel>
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
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Xem trước danh sách thẻ ({validation.data.cards.length} thẻ)
              </CardTitle>
              <CardDescription>
                {validation.summary.cardsWithHint} thẻ có gợi ý ·{' '}
                {validation.summary.cardsWithImages} thẻ có hình ảnh minh họa.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {validation.data.cards.slice(0, 30).map((card, index) => (
                <div
                  key={`preview-card-${index}`}
                  className="border-border bg-muted/20 flex flex-col gap-2 rounded-xl border p-3.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="font-mono text-xs">
                      Thẻ {index + 1}
                    </Badge>
                    {card.hint ? (
                      <Badge variant="secondary" className="gap-1 text-xs">
                        <LightbulbIcon className="size-3" aria-hidden="true" />
                        Gợi ý
                      </Badge>
                    ) : null}
                    {card.frontImageUrl || card.backImageUrl ? (
                      <Badge variant="secondary" className="gap-1 text-xs">
                        <ImageIcon className="size-3" aria-hidden="true" />
                        Ảnh
                      </Badge>
                    ) : null}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                      <span className="text-muted-foreground text-[11px] font-medium uppercase">
                        Mặt trước
                      </span>
                      <MarkdownContent content={card.front} compact />
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-muted-foreground text-[11px] font-medium uppercase">
                        Mặt sau
                      </span>
                      <MarkdownContent content={card.back} compact />
                    </div>
                  </div>
                </div>
              ))}
              {validation.data.cards.length > 30 ? (
                <p className="text-muted-foreground text-center text-xs">
                  Đang hiển thị 30 thẻ đầu tiên trên tổng số {validation.data.cards.length} thẻ.
                </p>
              ) : null}
            </CardContent>
          </Card>
        </>
      ) : null}

      <Separator />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="outline" onClick={onBackToInput} disabled={isPending}>
          <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
          Quay lại chỉnh JSON
        </Button>
        <Button type="button" onClick={handleSave} disabled={!canSave}>
          {isPending ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <SaveIcon data-icon="inline-start" aria-hidden="true" />
          )}
          {validation.valid ? 'Lưu bộ thẻ vào thư mục' : 'Vui lòng sửa lỗi JSON trước khi lưu'}
        </Button>
      </div>
    </div>
  )
}
